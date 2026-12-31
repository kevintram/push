import { act, render, screen } from '@testing-library/react'
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	type MockInstance,
	vi,
} from 'vitest'

import { AuthGate } from '../AuthGate'

const auth = vi.hoisted(() => ({
	clerkStatus: 'ready',
	isConvexAuthenticated: false,
	isLoaded: true,
	isSignedIn: false as boolean | undefined,
	signOut: vi.fn(async () => {}),
	userId: undefined as string | null | undefined,
}))

vi.mock('@clerk/react', () => ({
	SignIn: ({
		fallbackRedirectUrl,
		signUpFallbackRedirectUrl,
	}: {
		fallbackRedirectUrl: string
		signUpFallbackRedirectUrl: string
	}) => (
		<div
			data-sign-in-return-url={fallbackRedirectUrl}
			data-sign-up-return-url={signUpFallbackRedirectUrl}
			data-testid='sign-in-form'
		/>
	),
	useAuth: () => ({
		isLoaded: auth.isLoaded,
		isSignedIn: auth.isSignedIn,
		userId: auth.userId,
	}),
	useClerk: () => ({ signOut: auth.signOut, status: auth.clerkStatus }),
}))

vi.mock('convex/react', () => ({
	useConvexAuth: () => ({ isAuthenticated: auth.isConvexAuthenticated }),
}))

function signInAs(userId: string | null) {
	auth.userId = userId
	auth.isSignedIn = userId !== null
	auth.isConvexAuthenticated = userId !== null
}

// A new element each time, since React skips one it has already rendered.
function gate() {
	return (
		<AuthGate>
			<p>Route content</p>
		</AuthGate>
	)
}

function advance(ms: number) {
	act(() => {
		vi.advanceTimersByTime(ms)
	})
}

describe('AuthGate', () => {
	let reload: MockInstance

	beforeEach(() => {
		vi.useFakeTimers()
		auth.clerkStatus = 'ready'
		auth.isConvexAuthenticated = false
		auth.isLoaded = true
		auth.isSignedIn = false
		auth.signOut.mockClear()
		auth.userId = null
		reload = vi
			.spyOn(window.location, 'reload')
			.mockImplementation(() => {})
	})

	afterEach(() => {
		vi.useRealTimers()
		vi.restoreAllMocks()
		window.history.replaceState(null, '', '/')
	})

	it('shows the sign-in form on the page when signed out', () => {
		render(gate())

		expect(screen.getByTestId('sign-in-form')).toBeInTheDocument()
		expect(screen.queryByText('Route content')).not.toBeInTheDocument()
	})

	it("returns to the page that was asked for, without the form's hash", () => {
		window.history.replaceState(
			null,
			'',
			'/collection/abc?card=1#/factor-one',
		)

		render(gate())

		const form = screen.getByTestId('sign-in-form')
		expect(form).toHaveAttribute(
			'data-sign-in-return-url',
			'/collection/abc?card=1',
		)
		expect(form).toHaveAttribute(
			'data-sign-up-return-url',
			'/collection/abc?card=1',
		)
	})

	it('shows a spinner only once loading takes a while', () => {
		auth.isLoaded = false
		auth.isSignedIn = undefined
		auth.clerkStatus = 'loading'

		render(gate())

		expect(screen.queryByRole('status')).not.toBeInTheDocument()
		advance(500)
		expect(screen.getByRole('status')).toBeInTheDocument()
		expect(screen.queryByTestId('sign-in-form')).not.toBeInTheDocument()
	})

	it('explains when Clerk fails to load', () => {
		auth.isLoaded = false
		auth.isSignedIn = undefined
		auth.clerkStatus = 'error'

		render(gate())

		expect(screen.getByRole('alert')).toHaveTextContent(
			'Can’t reach sign-in',
		)
		expect(
			screen.getByRole('button', { name: 'Try again' }),
		).toBeInTheDocument()
	})

	it('waits for Convex to accept a session before calling it refused', () => {
		auth.isSignedIn = true

		render(gate())

		advance(9_999)
		expect(screen.queryByRole('alert')).not.toBeInTheDocument()
		expect(screen.queryByTestId('sign-in-form')).not.toBeInTheDocument()

		advance(1)
		expect(screen.getByRole('alert')).toHaveTextContent(
			'We couldn’t verify your session',
		)
		act(() => screen.getByRole('button', { name: 'Sign out' }).click())
		expect(auth.signOut).toHaveBeenCalledOnce()
	})

	it('does not count the time Clerk took to load against Convex', () => {
		auth.isLoaded = false
		auth.isSignedIn = undefined
		const view = render(gate())
		advance(9_000)

		auth.isLoaded = true
		auth.isSignedIn = true
		view.rerender(gate())
		advance(9_999)
		expect(screen.queryByRole('alert')).not.toBeInTheDocument()

		advance(1)
		expect(screen.getByRole('alert')).toBeInTheDocument()
	})

	it('gives way to the app when Convex accepts the session late', () => {
		auth.isSignedIn = true
		const view = render(gate())
		advance(10_000)
		expect(screen.getByRole('alert')).toBeInTheDocument()

		auth.isConvexAuthenticated = true
		view.rerender(gate())

		expect(screen.getByText('Route content')).toBeInTheDocument()
		expect(screen.queryByRole('alert')).not.toBeInTheDocument()
	})

	it('renders the app once Convex accepts the session', () => {
		auth.isSignedIn = true
		const view = render(gate())

		auth.isConvexAuthenticated = true
		view.rerender(gate())

		expect(screen.getByText('Route content')).toBeInTheDocument()
	})

	it.each([
		['after a sign-out', [null, 'user-b']],
		['directly, as from another tab', ['user-b']],
	])('reloads instead of showing the app to a new user %s', (_, users) => {
		signInAs('user-a')
		const view = render(gate())

		for (const user of users) {
			signInAs(user)
			view.rerender(gate())
		}

		expect(reload).toHaveBeenCalledOnce()
		expect(screen.queryByText('Route content')).not.toBeInTheDocument()
	})

	it('does not reload for the first sign-in, or the same user again', () => {
		const view = render(gate())

		for (const user of ['user-a', null, 'user-a']) {
			signInAs(user)
			view.rerender(gate())
		}

		expect(screen.getByText('Route content')).toBeInTheDocument()
		expect(reload).not.toHaveBeenCalled()
	})
})
