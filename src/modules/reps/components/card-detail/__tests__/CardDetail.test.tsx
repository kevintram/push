import type { Id } from '@convex/_generated/dataModel'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'

import { CardDetail, type CardTab } from '../CardDetail'

vi.mock('../../RepDialog', () => ({ RepDialog: () => null }))

vi.mock('@tanstack/react-query', () => ({
	useSuspenseQuery: ({ queryKey }: { queryKey: Array<string> }) => ({
		data: queryKey[0] === 'card' ? { prompt: 'Card' } : [],
	}),
}))
vi.mock('../../../api/cardQueries', () => ({
	cardQueries: { detail: () => ({ queryKey: ['card'] }) },
}))
vi.mock('../../../api/repQueries', () => ({
	repQueries: { listByCard: () => ({ queryKey: ['reps'] }) },
}))
vi.mock('../../../utils/cardSrs', () => ({ deriveCardSrsState: () => ({}) }))
vi.mock('../../CardActions', () => ({
	CardActions: () => null,
}))
vi.mock('../CardBreadcrumbs', () => ({ CardBreadcrumbs: () => null }))
vi.mock('../CardOverview', () => ({ CardOverview: () => null }))
vi.mock('../CardPropertiesPanel', () => ({ CardPropertiesPanel: () => null }))
vi.mock('../CardRepsPanel', () => ({
	CardRepsPanel: () => null,
}))

const firstCard = 'card-1' as Id<'cards'>
const secondCard = 'card-2' as Id<'cards'>
const STORAGE_KEY = 'cardDetailSidebarOpen'

function detail(tab: CardTab, cardId = firstCard) {
	return (
		<TooltipProvider delay={0}>
			<CardDetail
				cardId={cardId}
				activeTab={tab}
				tabLinks={{
					overview: <a href='#overview'>Overview</a>,
					reps: <a href='#reps'>Reps</a>,
				}}
			/>
		</TooltipProvider>
	)
}

describe('CardDetail', () => {
	beforeEach(() => {
		window.localStorage.clear()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('toggles the card details sidebar accessibly', () => {
		render(detail('overview'))

		const sidebarToggle = screen.getByRole('button', {
			name: 'Hide details',
		})
		const sidebar = screen.getByRole('complementary', {
			name: 'Card details',
		})
		expect(sidebarToggle).toHaveAttribute('aria-expanded', 'true')
		expect(sidebarToggle).toHaveAttribute('aria-controls', sidebar.id)

		fireEvent.click(sidebarToggle)
		expect(window.localStorage.getItem(STORAGE_KEY)).toBe('false')
		expect(
			screen.getByRole('button', { name: 'Show details' }),
		).toHaveAttribute('aria-expanded', 'false')
		expect(
			screen.queryByRole('complementary', { name: 'Card details' }),
		).not.toBeInTheDocument()

		fireEvent.click(screen.getByRole('button', { name: 'Show details' }))
		expect(window.localStorage.getItem(STORAGE_KEY)).toBe('true')
		expect(
			screen.getByRole('complementary', { name: 'Card details' }),
		).toBeInTheDocument()
	})

	it('remembers details visibility across cards and mounts', () => {
		const first = render(detail('overview'))
		fireEvent.click(screen.getByRole('button', { name: 'Hide details' }))
		first.unmount()

		const nextCard = render(detail('overview', secondCard))
		expect(
			screen.getByRole('button', { name: 'Show details' }),
		).toHaveAttribute('aria-expanded', 'false')
		expect(
			screen.queryByRole('complementary', { name: 'Card details' }),
		).not.toBeInTheDocument()
		nextCard.unmount()

		const standaloneCard = render(detail('reps', firstCard))
		expect(
			screen.getByRole('button', { name: 'Show details' }),
		).toBeInTheDocument()
		fireEvent.click(screen.getByRole('button', { name: 'Show details' }))
		standaloneCard.unmount()

		render(detail('overview', secondCard))
		expect(
			screen.getByRole('complementary', { name: 'Card details' }),
		).toBeInTheDocument()
	})

	it('keeps the details preference independent of the queue sidebar', () => {
		window.localStorage.setItem('reviewQueueSidebarOpen', 'false')
		render(detail('overview'))
		expect(
			screen.getByRole('complementary', { name: 'Card details' }),
		).toBeInTheDocument()
		fireEvent.click(screen.getByRole('button', { name: 'Hide details' }))
		fireEvent.click(screen.getByRole('button', { name: 'Show details' }))
		expect(window.localStorage.getItem('reviewQueueSidebarOpen')).toBe(
			'false',
		)
	})

	it('defaults to open for an invalid stored preference', () => {
		window.localStorage.setItem(STORAGE_KEY, 'invalid')
		render(detail('overview'))
		expect(
			screen.getByRole('complementary', { name: 'Card details' }),
		).toBeInTheDocument()
	})

	it('keeps the toggle usable when storage is unavailable', () => {
		vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
			throw new Error('Storage unavailable')
		})
		vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
			throw new Error('Storage unavailable')
		})
		render(detail('overview'))
		fireEvent.click(screen.getByRole('button', { name: 'Hide details' }))
		expect(
			screen.queryByRole('complementary', { name: 'Card details' }),
		).not.toBeInTheDocument()
		fireEvent.click(screen.getByRole('button', { name: 'Show details' }))
		expect(
			screen.getByRole('complementary', { name: 'Card details' }),
		).toBeInTheDocument()
	})
})
