import { useClerk, useUser } from '@clerk/react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { toastError } from '~/components/ui'

import { ProfilePopover } from '../ProfilePopover'

vi.mock('@clerk/react', () => ({
	useClerk: vi.fn(),
	useUser: vi.fn(),
}))

vi.mock('~/components/ui', async importOriginal => {
	const actual = await importOriginal<typeof import('~/components/ui')>()
	return {
		...actual,
		toastError: vi.fn(),
	}
})

const mockedUseClerk = vi.mocked(useClerk)
const mockedUseUser = vi.mocked(useUser)
const mockedToastError = vi.mocked(toastError)

describe('ProfilePopover', () => {
	const signOut = vi.fn(async () => {})

	beforeEach(() => {
		vi.clearAllMocks()
		mockedUseClerk.mockReturnValue({ signOut } as unknown as ReturnType<
			typeof useClerk
		>)
		mockedUseUser.mockReturnValue({
			isLoaded: true,
			isSignedIn: true,
			user: {
				primaryEmailAddress: {
					emailAddress: 'reader@example.com',
				},
			},
		} as unknown as ReturnType<typeof useUser>)
	})

	it('opens the popover from the expanded row and signs out to the application root', async () => {
		const user = userEvent.setup()
		render(<ProfilePopover />)

		const trigger = screen.getByRole('button', {
			name: 'reader@example.com',
		})
		await user.click(trigger)

		expect(screen.getAllByText('reader@example.com')).toHaveLength(2)
		await user.click(screen.getByRole('button', { name: 'Sign out' }))
		expect(signOut).toHaveBeenCalledWith({ redirectUrl: '/' })
	})

	it('renders an icon-only button when collapsed', async () => {
		const user = userEvent.setup()
		render(<ProfilePopover collapsed />)

		const trigger = screen.getByRole('button', { name: 'Profile' })
		await user.click(trigger)

		expect(screen.getByText('reader@example.com')).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'Sign out' }),
		).toBeInTheDocument()
	})

	it('reports a failed sign-out with toastError', async () => {
		const user = userEvent.setup()
		const error = new Error('Network down')
		signOut.mockRejectedValueOnce(error)

		render(<ProfilePopover />)

		await user.click(
			screen.getByRole('button', { name: 'reader@example.com' }),
		)
		await user.click(screen.getByRole('button', { name: 'Sign out' }))

		await vi.waitFor(() =>
			expect(mockedToastError).toHaveBeenCalledWith(
				'Failed to sign out',
				error,
			),
		)
	})
})
