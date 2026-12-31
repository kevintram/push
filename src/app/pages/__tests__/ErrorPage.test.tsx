import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConvexError } from 'convex/values'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ErrorPage } from '../ErrorPage'

describe('ErrorPage', () => {
	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('offers a reload to sign in when the session has ended', async () => {
		const reload = vi
			.spyOn(window.location, 'reload')
			.mockImplementation(() => {})
		render(
			<ErrorPage
				error={
					new ConvexError({
						code: 'signed_out',
						message: "You've been signed out",
					})
				}
				resetErrorBoundary={() => {}}
			/>,
		)

		expect(
			screen.getByRole('heading', { name: 'You’ve been signed out' }),
		).toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
		expect(reload).toHaveBeenCalledOnce()
	})

	it('shows any other error as it is', () => {
		render(
			<ErrorPage
				error={new Error('Card not found')}
				resetErrorBoundary={() => {}}
			/>,
		)

		expect(screen.getByText('Card not found')).toBeInTheDocument()
		expect(
			screen.queryByRole('button', { name: 'Sign in' }),
		).not.toBeInTheDocument()
	})
})
