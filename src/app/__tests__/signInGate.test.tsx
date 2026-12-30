import { render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { convexClient } from '~/lib/convex'

import { App } from '../App'
import { router } from '../router'

const auth = vi.hoisted(() => ({ isAuthenticated: false }))

vi.mock('~/modules/auth/components/AuthProvider', () => ({
	AuthProvider: ({ children }: { children: ReactNode }) => children,
}))

vi.mock('@clerk/react', () => ({
	SignIn: () => <p>Sign-in form</p>,
	useAuth: () => ({ isLoaded: true, isSignedIn: auth.isAuthenticated }),
	useClerk: () => ({ status: 'ready' }),
}))

vi.mock('convex/react', async importOriginal => ({
	...(await importOriginal<typeof import('convex/react')>()),
	useConvexAuth: () => auth,
}))

describe('sign-in gate', () => {
	beforeEach(() => {
		window.history.replaceState(null, '', '/collection/abc?card=k1')
	})

	it('runs no routes until sign-in is done, then opens the page asked for', async () => {
		const load = vi.spyOn(router, 'load')
		// Never answers, since what matters is what the page asks for.
		const query = vi
			.spyOn(convexClient, 'query')
			.mockReturnValue(new Promise(() => {}))
		vi.spyOn(convexClient, 'watchQuery').mockReturnValue({
			journal: () => undefined,
			localQueryResult: () => undefined,
			onUpdate: () => () => {},
		})
		const view = render(<App />)

		expect(screen.getByText('Sign-in form')).toBeInTheDocument()
		expect(load).not.toHaveBeenCalled()

		auth.isAuthenticated = true
		view.rerender(<App />)

		expect(screen.queryByText('Sign-in form')).not.toBeInTheDocument()
		await waitFor(() =>
			expect(query).toHaveBeenCalledWith(
				expect.anything(),
				expect.objectContaining({ collectionId: 'abc' }),
			),
		)
		expect(router.latestLocation.search).toEqual({ card: 'k1' })
	})
})
