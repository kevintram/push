import type { Id } from '@convex/_generated/dataModel'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'

import type { Rep } from '../../types/rep.types'
import { RepDialog } from '../RepDialog'

const data = vi.hoisted(() => ({
	reps: [] as Array<Rep>,
	update: vi.fn(),
	remove: vi.fn(),
}))

vi.mock('@tanstack/react-query', () => ({
	useQuery: ({ queryKey }: { queryKey: Array<string> }) => ({
		data: queryKey[0] === 'reps' ? data.reps : undefined,
	}),
}))

vi.mock('../../api/repQueries', () => ({
	repQueries: { listByCard: () => ({ queryKey: ['reps'] }) },
	useDeleteRep: () => ({ isPending: false, mutate: data.remove }),
	useUpdateRep: () => ({ mutate: data.update }),
}))

vi.mock('~/modules/collections/api/collectionQueries', () => ({
	collectionQueries: { detail: () => ({ queryKey: ['collection'] }) },
}))

vi.mock('~/modules/reps/api/cardQueries', () => ({
	cardQueries: { detail: () => ({ queryKey: ['card'] }) },
}))

vi.mock('../RepDialogBreadcrumbs', () => ({
	RepDialogBreadcrumbs: () => <a href='/card'>Card</a>,
}))

const cardId = 'card-1' as Id<'cards'>

function rep(id: string, date: string): Rep {
	return {
		_creationTime: 0,
		_id: id as Id<'reps'>,
		cardId,
		date,
		guess: `Guess ${id}`,
		ownerId: 'user-1',
		rating: 'good',
	} as Rep
}

function Harness({ openId }: { openId: string }) {
	const [repId, setRepId] = useState<Id<'reps'> | null>(openId as Id<'reps'>)
	return (
		<TooltipProvider>
			<RepDialog cardId={cardId} repId={repId} onRepIdChange={setRepId} />
			<output>{repId ?? 'closed'}</output>
		</TooltipProvider>
	)
}

const guess = () => screen.getByRole('textbox', { name: 'Guess' })
const button = (name: string) => screen.getByRole('button', { name })

describe('RepDialog', () => {
	afterEach(() => {
		vi.restoreAllMocks()
	})

	beforeEach(() => {
		data.update.mockReset()
		data.remove.mockReset()
		// Newest first, as the query returns them.
		data.reps = [
			rep('newest', '2026-12-08'),
			rep('middle', '2026-11-26'),
			rep('oldest', '2026-11-21'),
		]
	})

	it('steps through the reps with J and K, stopping at both ends', async () => {
		const user = userEvent.setup()
		render(<Harness openId='newest' />)

		expect(button('Newer rep')).toHaveAttribute('aria-disabled', 'true')
		await user.keyboard('k')
		expect(guess()).toHaveValue('Guess newest')

		await user.keyboard('j')
		expect(guess()).toHaveValue('Guess middle')
		await user.keyboard('j')
		expect(guess()).toHaveValue('Guess oldest')
		expect(button('Older rep')).toHaveAttribute('aria-disabled', 'true')
		await user.keyboard('j')
		expect(guess()).toHaveValue('Guess oldest')

		await user.keyboard('k')
		expect(guess()).toHaveValue('Guess middle')
	})

	it.each([
		['beside the dialog', true],
		['in its header', false],
	])(
		'steps with its buttons %s, and the keys still work after the last one',
		async (_, isDesktop) => {
			vi.spyOn(window, 'matchMedia').mockImplementation(
				query =>
					({
						matches: query.startsWith('(min-width') === isDesktop,
						addEventListener: vi.fn(),
						removeEventListener: vi.fn(),
					}) as unknown as MediaQueryList,
			)
			const user = userEvent.setup()
			render(<Harness openId='middle' />)

			await user.click(button('Older rep'))
			expect(guess()).toHaveValue('Guess oldest')
			await user.keyboard('k')
			expect(guess()).toHaveValue('Guess middle')
			await user.click(button('Newer rep'))
			expect(guess()).toHaveValue('Guess newest')
		},
	)

	it('types J and K in the guess, and saves it to its own rep on stepping', async () => {
		const user = userEvent.setup()
		render(<Harness openId='middle' />)

		await user.type(guess(), 'jk')
		expect(guess()).toHaveValue('Guess middlejk')
		await user.click(button('Older rep'))

		expect(guess()).toHaveValue('Guess oldest')
		expect(data.update).toHaveBeenCalledExactlyOnceWith({
			repId: 'middle',
			guess: 'Guess middlejk',
		})
	})

	it('asks before deleting, then closes', async () => {
		const user = userEvent.setup()
		const { rerender } = render(<Harness openId='middle' />)
		const askToDelete = async () => {
			await user.click(button('Rep actions'))
			await user.click(
				await screen.findByRole('menuitem', { name: 'Delete' }),
			)
			return screen.findByRole('dialog', { name: 'Delete rep?' })
		}

		await askToDelete()
		await user.click(screen.getByRole('button', { name: 'Cancel' }))
		expect(data.remove).not.toHaveBeenCalled()
		expect(guess()).toHaveValue('Guess middle')

		const confirmation = await askToDelete()
		await user.click(
			within(confirmation).getByRole('button', { name: 'Delete' }),
		)
		expect(data.remove).toHaveBeenCalledExactlyOnceWith(
			{ repId: 'middle' },
			expect.anything(),
		)

		data.reps = data.reps.filter(({ _id }) => _id !== 'middle')
		rerender(<Harness openId='middle' />)

		expect(await screen.findByText('closed')).toBeInTheDocument()
	})
})
