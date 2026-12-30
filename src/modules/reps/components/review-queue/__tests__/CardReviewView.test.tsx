import type { Id } from '@convex/_generated/dataModel'
import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'
import { toast } from '~/components/ui/Toast'
import type { Card } from '~/modules/reps/types/rep.types'
import { createTestQueryClient } from '~/testing/createTestQueryClient'
import type { DateString } from '~/types/date'
import { todayIso } from '~/utils/date'

import { ReviewQueueWorkspace } from '../ReviewQueueWorkspace'

const { mutate } = vi.hoisted(() => ({ mutate: vi.fn() }))

vi.mock('@convex-dev/react-query', () => ({
	convexQuery: (_: unknown, args: unknown) => ({
		queryKey: ['convex', args],
		queryFn: () => null,
	}),
	useConvexMutation: () =>
		Object.assign(mutate, { withOptimisticUpdate: () => mutate }),
}))
vi.mock('@tanstack/react-router', () => ({
	Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))
vi.mock('../../CardMetadataRow', () => ({ CardMetadataRow: () => null }))
vi.mock('../ReviewQueueSidebar', () => ({ ReviewQueueSidebar: () => null }))

const cards = ['First', 'Second'].map(prompt => ({
	_id: prompt as Id<'cards'>,
	collectionId: 'collection' as Id<'collections'>,
	prompt,
	answer: `${prompt} answer`,
})) as Array<Card>

const prompt = () => screen.getByRole('textbox', { name: 'Card prompt' })
const guess = () => screen.getByRole('textbox', { name: 'Guess' })

/** The due queue, which drops a card once it is reviewed. */
function DueQueue({ keepsCards }: { keepsCards: boolean }) {
	const [reviewed, setReviewed] = useState<Array<string>>([])
	mutate.mockImplementation(async (args: { cardId?: string }) => {
		// Undo sends the rep's ID instead of the card's.
		if (!keepsCards) setReviewed(args.cardId ? [args.cardId] : [])
		return {
			rep: { _id: 'rep-1', rating: 'good' },
			card: { prompt: 'First' },
		}
	})
	return (
		<ReviewQueueWorkspace
			cards={cards.filter(card => !reviewed.includes(card._id))}
			title='Due'
			today={'2026-09-13' as DateString}
		/>
	)
}

function renderQueue({ keepsCards = false } = {}) {
	render(
		<QueryClientProvider client={createTestQueryClient()}>
			<TooltipProvider delay={0}>
				<DueQueue keepsCards={keepsCards} />
			</TooltipProvider>
		</QueryClientProvider>,
	)
}

async function reviewFirstCard(user: ReturnType<typeof userEvent.setup>) {
	await user.type(guess(), 'My guess')
	await user.click(
		within(screen.getByRole('form', { name: 'New rep' })).getByRole(
			'radio',
			{ name: 'Good' },
		),
	)
	await user.click(screen.getByRole('button', { name: 'Create rep' }))
}

describe('CardReviewView', () => {
	beforeEach(() => {
		mutate.mockReset()
		vi.restoreAllMocks()
	})

	it.each([
		['drops reviewed cards', false],
		['keeps them', true],
	])(
		'moves to the next card with an empty form in a queue that %s',
		async (_, keepsCards) => {
			const user = userEvent.setup()
			renderQueue({ keepsCards })
			expect(prompt()).toHaveValue('First')
			await reviewFirstCard(user)

			await waitFor(() => expect(prompt()).toHaveValue('Second'))
			expect(guess()).toHaveValue('')
			expect(mutate).toHaveBeenCalledOnce()
			expect(mutate.mock.calls[0]?.[0]).toEqual({
				cardId: 'First',
				guess: 'My guess',
				rating: 'good',
				date: todayIso(),
			})
		},
	)

	it('brings back the card and what was typed when its rep is undone', async () => {
		const user = userEvent.setup()
		const addToast = vi.spyOn(toast, 'add')
		renderQueue()
		await reviewFirstCard(user)
		await waitFor(() => expect(prompt()).toHaveValue('Second'))
		await waitFor(() => expect(addToast).toHaveBeenCalled())

		const [{ actionProps }] = addToast.mock.lastCall!
		await act(async () => actionProps?.onClick?.({} as never))

		await waitFor(() => expect(prompt()).toHaveValue('First'))
		expect(guess()).toHaveValue('My guess')
		expect(screen.getByRole('radio', { name: 'Good' })).toBeChecked()
	})

	it('brings back what was typed when undone after going back to the card', async () => {
		const user = userEvent.setup()
		const addToast = vi.spyOn(toast, 'add')
		renderQueue({ keepsCards: true })
		await reviewFirstCard(user)
		await waitFor(() => expect(prompt()).toHaveValue('Second'))
		await waitFor(() => expect(addToast).toHaveBeenCalled())
		await user.click(screen.getByRole('button', { name: 'Previous card' }))
		expect(guess()).toHaveValue('')

		const [{ actionProps }] = addToast.mock.lastCall!
		await act(async () => actionProps?.onClick?.({} as never))

		await waitFor(() => expect(guess()).toHaveValue('My guess'))
		expect(screen.getByRole('radio', { name: 'Good' })).toBeChecked()
	})

	it('rates with a key after Escape, then writes in the guess again', async () => {
		const user = userEvent.setup()
		renderQueue()

		await user.type(guess(), 'one{Escape}')
		await user.keyboard('2')
		await user.type(guess(), ' two')

		expect(guess()).toHaveValue('one two')
		expect(screen.getByRole('radio', { name: 'Hard' })).toBeChecked()
	})

	it('rates with a key without focusing the form, but not while writing a guess', async () => {
		const user = userEvent.setup()
		renderQueue()

		await user.keyboard('2')
		expect(screen.getByRole('radio', { name: 'Hard' })).toBeChecked()

		await user.type(guess(), '3')
		expect(guess()).toHaveValue('3')
		expect(screen.getByRole('radio', { name: 'Hard' })).toBeChecked()
	})
})
