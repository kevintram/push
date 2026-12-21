import type { Id } from '@convex/_generated/dataModel'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'
import type { Card } from '~/modules/reps/types/rep.types'

import { ReviewQueueSidebar } from '../ReviewQueueSidebar'

vi.mock('~/modules/reps/components/CardMenu', () => ({ CardMenu: () => null }))
vi.mock('~/modules/reps/components/CardStatusToggles', () => ({
	CardStatusToggles: () => null,
}))
vi.mock('~/modules/reps/components/RepsPopover', () => ({
	RepsPopover: ({ card }: { card: Card }) => (
		<button type='button'>{card.repCount} reps</button>
	),
}))

function card(id: string, prompt: string, repCount: number) {
	return {
		_id: id as Id<'cards'>,
		prompt,
		answer: 'The answer',
		repCount,
	} as unknown as Card
}

function renderSidebar() {
	const onCardClick = vi.fn()
	render(
		<TooltipProvider>
			<ReviewQueueSidebar
				cards={[
					card('card-1', 'Osmosis', 7),
					card('card-2', 'What happens in S phase?', 5),
				]}
				currentCardId={'card-2' as Id<'cards'>}
				today='2026-12-21'
				onCardClick={onCardClick}
				onClose={vi.fn()}
			/>
		</TooltipProvider>,
	)
	return onCardClick
}

describe('ReviewQueueSidebar', () => {
	it('lists each card with its reps, without giving away the answer', () => {
		renderSidebar()

		const [first, second] = screen.getAllByRole('listitem')
		expect(
			within(first!).getByRole('button', { name: '7 reps' }),
		).toBeInTheDocument()
		expect(
			within(first!).getByRole('button', { name: 'Select Osmosis' }),
		).not.toHaveAttribute('aria-current')
		expect(
			within(second!).getByRole('button', { name: /^Select/ }),
		).toHaveAttribute('aria-current', 'true')
		expect(screen.queryByText('The answer')).not.toBeInTheDocument()
	})

	it('selects a card from its title or metadata, but not its rep count', async () => {
		const user = userEvent.setup()
		const onCardClick = renderSidebar()

		await user.click(screen.getByRole('button', { name: '7 reps' }))
		expect(onCardClick).not.toHaveBeenCalled()

		await user.click(screen.getByRole('button', { name: 'Select Osmosis' }))
		await user.click(screen.getAllByText('New')[0]!)
		expect(onCardClick.mock.calls).toEqual([['card-1'], ['card-1']])
	})
})
