import type { Id } from '@convex/_generated/dataModel'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { Rep } from '../../../types/rep.types'
import { CardRepsPanel } from '../CardRepsPanel'

const query = vi.hoisted(() => ({ data: [] as Array<Partial<Rep>> }))

vi.mock('@tanstack/react-query', () => ({
	useSuspenseQuery: () => query,
}))
vi.mock('../../../api/repQueries', () => ({
	repQueries: { listByCard: () => ({ queryKey: ['reps'] }) },
}))
vi.mock('@tanstack/react-router', () => ({
	Link: ({
		children,
		to,
		params,
	}: {
		children: React.ReactNode
		to: string
		params: { cardId: string }
	}) => <a href={to.replace('$cardId', params.cardId)}>{children}</a>,
}))
vi.mock('../../RepList', () => ({
	RepList: ({ reps }: { reps: Array<Rep> }) => (
		<ul>
			{reps.map(rep => (
				<li key={rep._id}>{rep._id}</li>
			))}
		</ul>
	),
}))

function rep(id: string, date: string): Partial<Rep> {
	return { _id: id as Id<'reps'>, date }
}

// Newest first, matching the order `listByCard` returns.
const dated = [
	rep('d4', '2026-04-01'),
	rep('d3', '2026-03-01'),
	rep('d2', '2026-02-01'),
	rep('d1', '2026-01-01'),
]

function renderPanel(onSeeAll?: () => void) {
	render(
		<CardRepsPanel cardId={'card-1' as Id<'cards'>} onSeeAll={onSeeAll} />,
	)
}

function shownIds() {
	return screen.queryAllByRole('listitem').map(item => item.textContent)
}

describe('CardRepsPanel', () => {
	it('shows the three most recent reps', () => {
		query.data = dated
		renderPanel()

		expect(shownIds()).toEqual(['d4', 'd3', 'd2'])
		expect(
			screen.getByRole('link', { name: 'See all' }),
		).toBeInTheDocument()
	})

	it('places "See all" after the reps', () => {
		query.data = dated
		renderPanel()

		const list = screen.getByRole('list')
		const seeAll = screen.getByRole('link', { name: 'See all' })
		expect(
			list.compareDocumentPosition(seeAll) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy()
	})

	it('hides "See all" when every rep is shown', () => {
		query.data = dated.slice(1)
		renderPanel(vi.fn())

		expect(shownIds()).toEqual(['d3', 'd2', 'd1'])
		expect(screen.queryByText('See all')).not.toBeInTheDocument()
	})

	it('shows all reps in place instead of navigating', () => {
		query.data = dated
		const onSeeAll = vi.fn()
		renderPanel(onSeeAll)

		expect(
			screen.queryByRole('link', { name: 'See all' }),
		).not.toBeInTheDocument()
		fireEvent.click(screen.getByRole('button', { name: 'See all' }))
		expect(onSeeAll).toHaveBeenCalledOnce()
	})

	it("links the title to the card's reps", () => {
		query.data = dated.slice(1)
		renderPanel()

		expect(screen.getByRole('link', { name: 'Reps' })).toHaveAttribute(
			'href',
			'/cards/card-1/reps',
		)
	})

	it('shows all reps in place from the title', () => {
		query.data = dated.slice(1)
		const onSeeAll = vi.fn()
		renderPanel(onSeeAll)

		expect(
			screen.queryByRole('link', { name: 'Reps' }),
		).not.toBeInTheDocument()
		fireEvent.click(screen.getByRole('button', { name: 'Reps' }))
		expect(onSeeAll).toHaveBeenCalledOnce()
	})
})
