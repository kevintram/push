import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createPortal } from 'react-dom'
import { expect, it, vi } from 'vitest'

import { isCardClick } from '../isCardClick'

it('counts a click on the row, but not on its buttons or popups', async () => {
	const user = userEvent.setup()
	const onClick = vi.fn()
	render(
		<div onClick={event => onClick(isCardClick(event))}>
			<span>Due today</span>
			<button type='button'>
				<span>7 reps</span>
			</button>
			{createPortal(<p>Popup text</p>, document.body)}
		</div>,
	)

	await user.click(screen.getByText('Due today'))
	await user.click(screen.getByText('7 reps'))
	await user.click(screen.getByText('Popup text'))
	expect(onClick.mock.calls).toEqual([[true], [false], [false]])
})
