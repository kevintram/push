import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Rating } from '../../types/rep.types'
import { RatingMenu } from '../RatingMenu'

function renderMenu(rating?: Rating) {
	const onSetRating = vi.fn()
	render(
		<RatingMenu
			onSetRating={onSetRating}
			rating={rating}
			trigger={<button type='button' />}
		>
			Rating
		</RatingMenu>,
	)
	return onSetRating
}

describe('RatingMenu', () => {
	it('picks a rating with its key while the menu is open, and closes it', async () => {
		const user = userEvent.setup()
		const onSetRating = renderMenu('good')

		// Opened from the keyboard, focus lands on an item, not the menu.
		screen.getByRole('button', { name: 'Good' }).focus()
		await user.keyboard('{Enter}')
		await screen.findByRole('menu')
		await user.keyboard('2')
		expect(onSetRating).toHaveBeenCalledWith('hard')
		expect(screen.queryByRole('menu')).not.toBeInTheDocument()
	})

	it('leaves the rating keys alone while the menu is closed', async () => {
		const user = userEvent.setup()
		const onSetRating = renderMenu()

		screen.getByRole('button', { name: 'Rate' }).focus()
		await user.keyboard('3')
		expect(onSetRating).not.toHaveBeenCalled()
	})
})
