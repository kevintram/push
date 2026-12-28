import type { Id } from '@convex/_generated/dataModel'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { useIsCurrentCard } from '../useCurrentCard'

function Row({ id }: { id: string }) {
	const isCurrent = useIsCurrentCard(id as Id<'cards'>)
	return (
		<li data-collection-row aria-current={isCurrent}>
			<a href={`#${id}`} data-card-id={id}>
				{id}
			</a>
		</li>
	)
}

function renderRows() {
	const user = userEvent.setup()
	render(
		<>
			<ul>
				<Row id='first' />
				<Row id='second' />
			</ul>
			<p>Outside</p>
		</>,
	)
	return {
		user,
		pointAt: (name: string, x: number) =>
			user.pointer({
				target: screen.getByText(name),
				coords: { clientX: x, clientY: 0 },
			}),
		current: () =>
			screen.queryByRole('listitem', { current: true })?.textContent ??
			null,
	}
}

describe('useIsCurrentCard', () => {
	it('follows the pointer', async () => {
		const { pointAt, current } = renderRows()
		expect(current()).toBeNull()

		await pointAt('first', 10)
		expect(current()).toBe('first')
		await pointAt('second', 20)
		expect(current()).toBe('second')
		await pointAt('Outside', 30)
		expect(current()).toBeNull()
	})

	it('ignores a resting pointer after a navigation key until it really moves', async () => {
		const { user, pointAt, current } = renderRows()

		await pointAt('second', 10)
		await user.keyboard('{Escape}')
		expect(current()).toBeNull()

		await pointAt('second', 11)
		expect(current()).toBeNull()
		await pointAt('second', 20)
		expect(current()).toBe('second')
	})

	it('takes the card the keyboard tabbed into over the one pointed at', async () => {
		const { user, pointAt, current } = renderRows()

		await pointAt('second', 10)
		await user.tab()
		expect(current()).toBe('first')
	})
})
