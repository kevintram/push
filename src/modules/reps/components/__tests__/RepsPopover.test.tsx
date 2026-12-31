import type { Id } from '@convex/_generated/dataModel'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { DialogContent, DialogTitle, TooltipProvider } from '~/components/ui'

import type { Card, Rep } from '../../types/rep.types'
import type { RepDialogContent } from '../RepDialogContent'
import { RepsPopover } from '../RepsPopover'

const data = vi.hoisted(() => ({
	reps: [] as Array<unknown>,
}))

vi.mock('../../api/repQueries', () => ({
	useUpdateRep: () => ({ mutate: vi.fn() }),
	useDeleteRep: () => ({ isPending: false, mutate: vi.fn() }),
	repQueries: {
		listByCard: (cardId: string) => ({
			queryKey: ['reps', cardId],
			queryFn: () => Promise.resolve(data.reps),
		}),
	},
}))

// The dialog's own contents are covered by its tests.
vi.mock('../RepDialogContent', () => ({
	RepDialogContent: ({
		rep,
		finalFocus,
	}: Pick<ComponentProps<typeof RepDialogContent>, 'rep' | 'finalFocus'>) => (
		<DialogContent finalFocus={finalFocus}>
			<DialogTitle>Rep on {rep.date}</DialogTitle>
		</DialogContent>
	),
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

let client: QueryClient

/** The card row around the popover, which drops it once no reps are left. */
function Row({ repCount }: { repCount: number }) {
	const rowRef = useRef<HTMLDivElement>(null)
	return (
		<QueryClientProvider client={client}>
			<TooltipProvider>
				<div ref={rowRef}>
					{repCount > 0 ? (
						<RepsPopover
							align='start'
							anchor={rowRef}
							card={
								{ _id: 'card-1', repCount } as unknown as Card
							}
							today='2026-12-20'
						/>
					) : null}
					<button type='button'>Card actions</button>
				</div>
			</TooltipProvider>
		</QueryClientProvider>
	)
}

async function openReps(reps: Array<Rep>) {
	data.reps = reps
	const user = userEvent.setup()
	client = new QueryClient()
	const { rerender } = render(<Row repCount={reps.length} />)
	await user.click(
		screen.getByRole('button', { name: new RegExp(`^${reps.length} rep`) }),
	)
	return {
		rerender,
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
		expect(newest).toHaveTextContent(/12d ago$/)
		expect(newest).toHaveTextContent('Good')
		expect(newest).toHaveTextContent('Dec 8')
		expect(newest).toHaveTextContent('Has a guess')
		expect(newest).toHaveTextContent('+7d')
		expect(middle).toHaveTextContent(/^Miss.*12d before the next rep$/)
		expect(middle).toHaveTextContent('−3d')
		expect(middle).not.toHaveTextContent('Has a guess')
		// Two reps on one day have no time between them.
		expect(oldest).toHaveTextContent(/^Good.*new$/)
	})

	it('opens a rep from its row, by click or Enter', async () => {
		const { user, popover } = await openReps([
			rep('rep-2', { date: '2026-12-08' }),
			rep('rep-1', { date: '2026-11-26', stabilityAfter: 8 }),
		])

		// The strength sits above the row's trigger for its tooltip.
		await user.click(await within(popover).findByText('8d'))
		expect(
			await screen.findByRole('dialog', { name: 'Rep on 2026-11-26' }),
		).toBeVisible()
		// The dialog takes the popover's place, then hands focus back.
		expect(
			screen.queryByRole('dialog', { name: 'Reps' }),
		).not.toBeInTheDocument()
		await user.keyboard('{Escape}')
		const count = screen.getByRole('button', { name: '2 reps' })
		await waitFor(() => expect(count).toHaveFocus())

		await user.keyboard('{Enter}')
		;(
			await screen.findByRole('button', { name: 'Open rep from Dec 8' })
		).focus()
		await user.keyboard('{Enter}')
		expect(
			await screen.findByRole('dialog', { name: 'Rep on 2026-12-08' }),
		).toBeVisible()
	})

	it('moves focus along the row when the last rep is deleted', async () => {
		const { rerender, user, popover } = await openReps([
			rep('rep-1', { date: '2026-12-08' }),
		])
		await user.click(await within(popover).findByRole('button'))
		await screen.findByRole('dialog', { name: 'Rep on 2026-12-08' })

		rerender(<Row repCount={0} />)

		await waitFor(() =>
			expect(
				screen.getByRole('button', { name: 'Card actions' }),
			).toHaveFocus(),
		)
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
	})
})
