import type { Id } from '@convex/_generated/dataModel'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DialogContent, DialogTitle, TooltipProvider } from '~/components/ui'

import type { Card, Rep } from '../../types/rep.types'
import type { RepDialogContent } from '../RepDialogContent'
import { RepsPopover } from '../RepsPopover'

const data = vi.hoisted(() => ({
	reps: [] as Array<unknown>,
	remove: vi.fn(),
}))

vi.mock('../../api/repQueries', () => ({
	useUpdateRep: () => ({ mutate: vi.fn() }),
	useDeleteRep: () => ({ isPending: false, mutate: data.remove }),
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
	beforeEach(() => {
		data.remove.mockReset()
	})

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

	it('says when a card has no reps', async () => {
		const { popover } = await openReps([])

		expect(
			await within(popover).findByText('No reps yet'),
		).toBeInTheDocument()
		expect(within(popover).queryByRole('list')).not.toBeInTheDocument()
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

	it("deletes a rep from its row's menu", async () => {
		const { user, popover } = await openReps([
			rep('rep-1', { date: '2026-12-08' }),
		])

		await user.click(
			await within(popover).findByRole('button', { name: 'Rep actions' }),
		)
		await user.click(
			await screen.findByRole('menuitem', { name: 'Delete' }),
		)
		await user.click(await screen.findByRole('button', { name: 'Delete' }))

		expect(data.remove).toHaveBeenCalledExactlyOnceWith(
			{ repId: 'rep-1' },
			expect.anything(),
		)
	})

	it('shows the same list as a sheet on a narrow screen', async () => {
		vi.spyOn(window, 'matchMedia').mockReturnValue({
			matches: true,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		} as unknown as MediaQueryList)
		const { popover } = await openReps([
			rep('rep-1', { date: '2026-12-08' }),
		])

		expect(await within(popover).findByRole('listitem')).toHaveTextContent(
			'Dec 8',
		)
		// Held to the screen, not placed by the rep count.
		expect(popover.parentElement).toHaveStyle({ position: 'fixed' })
		vi.restoreAllMocks()
	})
})
