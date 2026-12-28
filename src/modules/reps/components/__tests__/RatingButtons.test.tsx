import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'

import { RatingButtons } from '../RatingButtons'

describe('RatingButtons', () => {
	it('lists the ratings, with none checked when unrated', () => {
		render(
			<RatingButtons
				hotkeyTarget={null}
				onSetRating={vi.fn()}
				rating={undefined}
			/>,
		)

		const radios = screen.getAllByRole('radio')
		expect(radios.map(radio => radio.textContent)).toEqual([
			'Miss1',
			'Hard2',
			'Good3',
			'Easy4',
		])
		for (const radio of radios) expect(radio).not.toBeChecked()
	})

	it('picks a rating on click', async () => {
		const user = userEvent.setup()
		const onSetRating = vi.fn()
		render(
			<RatingButtons
				hotkeyTarget={null}
				onSetRating={onSetRating}
				rating='good'
			/>,
		)

		await user.click(screen.getByRole('radio', { name: 'Easy' }))
		expect(onSetRating).toHaveBeenLastCalledWith('easy')
	})

	it("shows a choice's key in a tooltip only while the tray hides it", async () => {
		const user = userEvent.setup()
		// jsdom lays nothing out, so state whether the key takes up space.
		const keyRects = vi.spyOn(Element.prototype, 'getClientRects')
		render(
			<TooltipProvider delay={0}>
				<RatingButtons
					hotkeyTarget={null}
					onSetRating={vi.fn()}
					rating='good'
				/>
			</TooltipProvider>,
		)

		keyRects.mockReturnValue([new DOMRect()] as unknown as DOMRectList)
		await user.hover(screen.getByRole('radio', { name: 'Hard' }))
		expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

		await user.unhover(screen.getByRole('radio', { name: 'Hard' }))
		keyRects.mockReturnValue([] as unknown as DOMRectList)
		await user.hover(screen.getByRole('radio', { name: 'Easy' }))
		expect(await screen.findByRole('tooltip')).toHaveTextContent('Easy4')
		keyRects.mockRestore()
	})

	it('picks a rating from the menu the tray collapses into', async () => {
		const user = userEvent.setup()
		const onSetRating = vi.fn()
		render(
			<RatingButtons
				hotkeyTarget={null}
				onSetRating={onSetRating}
				rating='good'
			/>,
		)

		await user.click(screen.getByRole('button', { name: 'Good' }))
		await user.click(screen.getByRole('menuitemradio', { name: 'Hard' }))
		expect(onSetRating).toHaveBeenLastCalledWith('hard')
		expect(screen.queryByRole('menu')).not.toBeInTheDocument()
	})

	it('picks a rating with its key anywhere in its hotkey target, except while typing', async () => {
		const user = userEvent.setup()
		const onSetRating = vi.fn()
		function Modal() {
			const [target, setTarget] = useState<HTMLDivElement | null>(null)
			return (
				<div ref={setTarget}>
					<button type='button'>Inside</button>
					<textarea aria-label='Description' />
					<RatingButtons
						hotkeyTarget={target}
						onSetRating={onSetRating}
						rating='good'
					/>
				</div>
			)
		}
		render(<Modal />)

		await user.type(
			screen.getByRole('textbox', { name: 'Description' }),
			'2',
		)
		// The current rating's own key changes nothing.
		screen.getByRole('button', { name: 'Inside' }).focus()
		await user.keyboard('3')
		expect(onSetRating).not.toHaveBeenCalled()

		await user.keyboard('4')
		expect(onSetRating).toHaveBeenLastCalledWith('easy')
	})
})
