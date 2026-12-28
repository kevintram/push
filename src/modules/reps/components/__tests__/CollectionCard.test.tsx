import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'

import type { Card, CardSrsState } from '../../types/rep.types'
import { CollectionCard } from '../CollectionCard'

const navigate = vi.fn()
const hide = vi.hoisted(() => ({ mode: 'off' as 'on' | 'off' }))

vi.mock('@tanstack/react-router', () => ({
	Link: ({
		children,
		params,
		...props
	}: ComponentProps<'a'> & {
		params?: { cardId: string }
		to?: string
	}) => (
		<a href={`/cards/${params?.cardId}`} {...props}>
			{children}
		</a>
	),
	useNavigate: () => navigate,
}))

vi.mock('../../hide-mode/useHideMode', () => ({
	useHideMode: () => ({ hideMode: hide.mode }),
}))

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
	render(
		<TooltipProvider delay={0}>
			<ul>
				<CollectionCard
					card={card}
					srs={reviewed}
					today='2026-08-09'
					active={false}
					onSelect={onSelect}
					{...props}
				/>
			</ul>
		</TooltipProvider>,
	)
	return { onSelect, row: screen.getByRole('listitem') }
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
	beforeEach(() => {
		hide.mode = 'off'
		navigate.mockClear()
	})

	it('shows the prompt, answer, and metadata', () => {
		const { row } = renderCard()

		expect(
			screen.getByRole('link', { name: 'What happens in S phase?' }),
		).toHaveAttribute('href', '/cards/card-1')
		expect(screen.getByText('DNA replicates')).toBeVisible()
		expectMetadata(row)
	})

	it('keeps the metadata in hide mode, and shows and hides the answer on click', async () => {
		hide.mode = 'on'
		const user = userEvent.setup()
		const { row, onSelect } = renderCard()

		expect(screen.getByText('DNA replicates')).toHaveAttribute('inert')
		expectMetadata(row)

		await user.click(screen.getByRole('button', { name: 'Show answer' }))
		expect(screen.getByText('DNA replicates')).not.toHaveAttribute('inert')

		await user.click(screen.getByRole('button', { name: 'Hide answer' }))
		expect(screen.getByText('DNA replicates')).toHaveAttribute('inert')
		expect(onSelect).not.toHaveBeenCalled()
	})

	it('has no answer button when there is nothing to hide', () => {
		renderCard()
		expect(
			screen.queryByRole('button', { name: /answer/ }),
		).not.toBeInTheDocument()

		cleanup()
		hide.mode = 'on'
		renderCard({ card: { ...card, answer: '' } })
		expect(
			screen.queryByRole('button', { name: /answer/ }),
		).not.toBeInTheDocument()
	})

	it("shows the selected card's answer with R", async () => {
		hide.mode = 'on'
		const user = userEvent.setup()
		renderCard({ active: true })

		await user.keyboard('r')

		expect(screen.getByText('DNA replicates')).not.toHaveAttribute('inert')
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

	it('selects on a click and opens on a double click, metadata included', async () => {
		const user = userEvent.setup()
		const { onSelect } = renderCard()

		await user.click(screen.getByRole('link'))
		await user.click(screen.getByText('Tomorrow'))
		expect(onSelect).toHaveBeenCalledTimes(2)
		expect(navigate).not.toHaveBeenCalled()

		await user.dblClick(screen.getByText('Tomorrow'))
		expect(navigate).toHaveBeenCalledWith({
			to: '/cards/$cardId',
			params: { cardId: 'card-1' },
		})
	})
})
