import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'

import type { Card, CardSrsState } from '../../types/rep.types'
import { CollectionCard } from '../CollectionCard'

vi.mock('../CardMenu', () => ({
	CardMenu: () => <button type='button'>Card actions</button>,
}))

vi.mock('../RepsPopover', () => ({
	RepsPopover: ({ card }: { card: Card }) => (
		<span>{card.repCount} reps</span>
	),
}))

vi.mock('../CardStatusToggles', () => ({
	CardStatusToggles: () => null,
}))

const card = {
	_id: 'card-1',
	prompt: 'What happens in S phase?',
	answer: 'DNA replicates',
	repCount: 5,
} as unknown as Card

const reviewed: CardSrsState = {
	lastRepAt: '2026-08-01',
	lastRating: 'good',
	nextDueAt: '2026-08-10',
	retrievability: 0.85,
	stability: 12,
}

const unreviewed: CardSrsState = {
	lastRepAt: null,
	lastRating: null,
	nextDueAt: null,
	retrievability: null,
	stability: null,
}

function renderCard(
	props: Partial<ComponentProps<typeof CollectionCard>> = {},
) {
	const onSelect = vi.fn()
	const onEdit = vi.fn()
	render(
		<TooltipProvider delay={0}>
			<ul>
				<CollectionCard
					card={card}
					srs={reviewed}
					today='2026-08-09'
					active={false}
					editingFrom={null}
					onSelect={onSelect}
					onEdit={onEdit}
					onEditEnd={vi.fn()}
					{...props}
				/>
			</ul>
		</TooltipProvider>,
	)
	return { onSelect, onEdit, row: screen.getByRole('listitem') }
}

function expectMetadata(row: HTMLElement) {
	expect(within(row).getByText('Tomorrow')).toBeVisible()
	expect(within(row).getByText('12d')).toBeVisible()
	expect(within(row).getByText('5', { exact: false })).toHaveTextContent(
		'5 reps',
	)
	expect(
		within(row).getByRole('button', { name: 'Card actions' }),
	).toBeVisible()
}

describe('CollectionCard', () => {
	it('shows the prompt, answer, and metadata', () => {
		const { row } = renderCard()

		expect(
			screen.getByRole('button', { name: 'What happens in S phase?' }),
		).toBeVisible()
		expect(screen.getByText('DNA replicates')).toBeVisible()
		expectMetadata(row)
	})

	it('calls a card without reps new', () => {
		const { row } = renderCard({
			card: { ...card, repCount: 0 },
			srs: unreviewed,
		})

		expect(within(row).getByText('New')).toBeVisible()
		expect(within(row).getByText('0', { exact: false })).toHaveTextContent(
			'0 reps',
		)
	})

	it('says a retired card is retired in place of its due date', () => {
		const { row } = renderCard({ card: { ...card, retiredAt: 1 } })

		expect(within(row).getByText('Retired')).toBeVisible()
		expect(within(row).queryByText('Tomorrow')).not.toBeInTheDocument()
	})

	it('selects on a click anywhere, and edits the side that is double-clicked', async () => {
		const user = userEvent.setup()
		const { onSelect, onEdit } = renderCard()

		await user.click(screen.getByText('What happens in S phase?'))
		await user.click(screen.getByText('DNA replicates'))
		await user.click(screen.getByText('Tomorrow'))
		expect(onSelect).toHaveBeenCalledTimes(3)

		await user.dblClick(screen.getByText('Tomorrow'))
		expect(onEdit).not.toHaveBeenCalled()

		await user.dblClick(screen.getByText('DNA replicates'))
		expect(onEdit).toHaveBeenLastCalledWith(
			expect.objectContaining({ field: 'answer' }),
		)
		await user.dblClick(screen.getByText('What happens in S phase?'))
		expect(onEdit).toHaveBeenLastCalledWith(
			expect.objectContaining({ field: 'prompt' }),
		)
	})

	it('edits with the cursor where the double click was', async () => {
		const user = userEvent.setup()
		const { onEdit } = renderCard()
		const answer = screen.getByText('DNA replicates')
		document.caretPositionFromPoint = () =>
			({
				offsetNode: answer.firstChild,
				offset: 4,
			}) as unknown as CaretPosition

		await user.dblClick(answer)
		expect(onEdit).toHaveBeenLastCalledWith({ field: 'answer', offset: 4 })

		// Text of another card, say, is no place for this card's cursor.
		await user.dblClick(screen.getByText('What happens in S phase?'))
		expect(onEdit).toHaveBeenLastCalledWith({
			field: 'prompt',
			offset: null,
		})

		Reflect.deleteProperty(document, 'caretPositionFromPoint')
	})

	it.each(['Shift', 'Meta', 'Control'])(
		'leaves a double click with %s to the selection',
		async key => {
			const user = userEvent.setup()
			const { onEdit } = renderCard()

			await user.keyboard(`{${key}>}`)
			await user.dblClick(screen.getByText('DNA replicates'))
			await user.keyboard(`{/${key}}`)
			expect(onEdit).not.toHaveBeenCalled()
		},
	)
})
