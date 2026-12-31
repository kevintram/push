import type { Id } from '@convex/_generated/dataModel'
import { QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConvexError } from 'convex/values'
import { beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'
import { toast } from '~/components/ui/Toast'
import { createTestQueryClient } from '~/testing/createTestQueryClient'
import { toastTitleText } from '~/testing/toastTitleText'
import { todayIso } from '~/utils/date'

import { RepForm } from '../RepForm'

const { createRep } = vi.hoisted(() => ({ createRep: vi.fn() }))

// How the server answers a rated rep, which the toast describes.
const created = {
	rep: {
		_id: 'rep-1',
		rating: 'good',
		stabilityBefore: 3,
		stabilityAfter: 9,
	},
	card: { prompt: 'Gracias', dueDate: '2026-11-08' },
}

vi.mock('@convex-dev/react-query', () => ({
	convexQuery: vi.fn(),
	useConvexMutation: () => createRep,
}))

const rateGood = () =>
	fireEvent.click(screen.getByRole('button', { name: 'Good' }))

const cardId = 'card-1' as Id<'cards'>

function renderForm() {
	return render(
		<QueryClientProvider client={createTestQueryClient()}>
			<TooltipProvider delay={0}>
				<RepForm cardId={cardId} onCreated={vi.fn()} />
			</TooltipProvider>
		</QueryClientProvider>,
	)
}

describe('RepForm', () => {
	beforeEach(() => {
		createRep.mockReset()
		createRep.mockResolvedValue(created)
	})

	it('creates a rep with the guess when a rating is picked', async () => {
		renderForm()

		fireEvent.change(screen.getByRole('textbox', { name: 'Guess' }), {
			target: { value: 'A rep' },
		})
		expect(createRep).not.toHaveBeenCalled()
		rateGood()

		await waitFor(() => expect(createRep).toHaveBeenCalledOnce())
		expect(createRep.mock.calls[0]?.[0]).toEqual({
			cardId,
			guess: 'A rep',
			rating: 'good',
			date: todayIso(),
		})
	})

	it('does not create a rep while moving between the ratings', async () => {
		const user = userEvent.setup()
		renderForm()

		screen.getByRole('button', { name: 'Miss' }).focus()
		await user.keyboard('{ArrowRight}{ArrowDown}')
		await user.tab()

		expect(screen.getByRole('button', { name: 'Hard' })).toHaveFocus()
		expect(createRep).not.toHaveBeenCalled()
	})

	it('creates one rep however long a rating key is held', async () => {
		renderForm()

		fireEvent.keyDown(document.body, { key: '3', repeat: true })
		expect(createRep).not.toHaveBeenCalled()
		fireEvent.keyDown(document.body, { key: '3' })

		await waitFor(() => expect(createRep).toHaveBeenCalledOnce())
	})

	it('creates one rep from a key pressed in the narrow menu', async () => {
		const user = userEvent.setup()
		renderForm()

		await user.click(screen.getByRole('button', { name: 'Rate' }))
		await screen.findByRole('menu')
		await user.keyboard('2')

		await waitFor(() => expect(createRep).toHaveBeenCalled())
		expect(createRep).toHaveBeenCalledOnce()
	})

	it('clears the draft after a successful create', async () => {
		renderForm()

		const guess = screen.getByRole('textbox', {
			name: 'Guess',
		})
		fireEvent.change(guess, { target: { value: 'A rep' } })
		rateGood()

		await waitFor(() => expect(guess).toHaveValue(''))
	})

	it('names the rating and card in the toast', async () => {
		const addToast = vi.spyOn(toast, 'add')
		renderForm()

		fireEvent.change(screen.getByRole('textbox', { name: 'Guess' }), {
			target: { value: 'A rep' },
		})
		rateGood()

		await waitFor(() => expect(addToast).toHaveBeenCalled())
		const [{ title }] = addToast.mock.lastCall!
		expect(toastTitleText(title)).toBe('Good on **Gracias**')
	})

	it('preserves the draft when creation fails', async () => {
		const addToast = vi.spyOn(toast, 'add')
		createRep.mockRejectedValue(new ConvexError('Card not found'))
		renderForm()

		const guess = screen.getByRole('textbox', {
			name: 'Guess',
		})
		fireEvent.change(guess, { target: { value: 'Keep this draft' } })
		rateGood()

		await waitFor(() =>
			expect(addToast).toHaveBeenCalledWith({
				description: 'Card not found',
				title: 'Failed to create rep',
				type: 'error',
			}),
		)
		expect(guess).toHaveValue('Keep this draft')
	})

	it('brings the draft back when the rep is undone', async () => {
		const addToast = vi.spyOn(toast, 'add')
		renderForm()

		const guess = screen.getByRole('textbox', {
			name: 'Guess',
		})
		fireEvent.change(guess, { target: { value: 'Undo me' } })
		rateGood()
		await waitFor(() => expect(guess).toHaveValue(''))
		await undoLastToast(addToast)

		await waitFor(() =>
			expect(screen.getByRole('textbox', { name: 'Guess' })).toHaveValue(
				'Undo me',
			),
		)
		expect(createRep).toHaveBeenLastCalledWith({ repId: 'rep-1' })
	})
})

/** Clicks Undo on the most recent toast. */
async function undoLastToast(addToast: MockInstance<typeof toast.add>) {
	const [{ actionProps }] = addToast.mock.lastCall!
	await act(async () => actionProps?.onClick?.({} as never))
}
