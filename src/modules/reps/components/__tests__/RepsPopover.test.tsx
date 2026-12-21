import type { Id } from '@convex/_generated/dataModel'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'

import type { Card, Rep } from '../../types/rep.types'
import { RepsPopover } from '../RepsPopover'

const data = vi.hoisted(() => ({ reps: [] as Array<unknown> }))

vi.mock('../../api/repQueries', () => ({
	repQueries: {
		listByCard: (cardId: string) => ({
			queryKey: ['reps', cardId],
			queryFn: () => Promise.resolve(data.reps),
		}),
	},
}))

function rep(id: string, overrides: Partial<Rep>): Rep {
	return {
		_creationTime: 0,
		_id: id as Id<'reps'>,
		cardId: 'card-1' as Id<'cards'>,
		guess: '',
		ownerId: 'user-1',
		rating: 'good',
		...overrides,
	} as Rep
}

async function openReps(reps: Array<Rep>) {
	data.reps = reps
	const user = userEvent.setup()
	render(
		<QueryClientProvider client={new QueryClient()}>
			<TooltipProvider>
				<RepsPopover
					card={
						{
							_id: 'card-1',
							repCount: reps.length,
						} as unknown as Card
					}
					today='2026-12-20'
					anchor={null}
				/>
			</TooltipProvider>
		</QueryClientProvider>,
	)
	await user.click(
		screen.getByRole('button', { name: new RegExp(`^${reps.length} rep`) }),
	)
	return {
		user,
		popover: await screen.findByRole('dialog', { name: 'Reps' }),
	}
}

describe('RepsPopover', () => {
	it('lists the reps in order with the days between them', async () => {
		const { popover } = await openReps([
			rep('rep-3', {
				date: '2026-12-08',
				guess: 'DNA replicates',
				stabilityBefore: 5,
				stabilityAfter: 12,
			}),
			rep('rep-2', {
				date: '2026-11-26',
				rating: 'miss',
				stabilityBefore: 8,
				stabilityAfter: 5,
			}),
			rep('rep-1', { date: '2026-11-26', stabilityAfter: 8 }),
		])

		const rows = await within(popover).findAllByRole('listitem')
		expect(rows).toHaveLength(3)
		const [newest, middle, oldest] = rows as [
			HTMLElement,
			HTMLElement,
			HTMLElement,
		]
		expect(newest).toHaveTextContent('12d ago')
		expect(newest).toHaveTextContent('Good')
		expect(newest).toHaveTextContent('Dec 8')
		expect(newest).toHaveTextContent('Has a guess')
		expect(newest).toHaveTextContent('+7d')
		expect(middle).toHaveTextContent(/^12dMiss/)
		expect(middle).toHaveTextContent('−3d')
		expect(middle).not.toHaveTextContent('Has a guess')
		// Two reps on one day have no time between them.
		expect(oldest).toHaveTextContent(/^Good/)
		expect(oldest).toHaveTextContent('new')
	})

	it('shows only its header for a card without reps', async () => {
		const { popover } = await openReps([])

		expect(
			within(popover).getByRole('button', { name: 'New rep' }),
		).toBeInTheDocument()
		expect(within(popover).queryByRole('list')).not.toBeInTheDocument()
	})
})
