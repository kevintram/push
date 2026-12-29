import type { Id } from '@convex/_generated/dataModel'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Dialog } from '~/components/ui'
import type { DateString } from '~/types/date'

import type { Rep } from '../../types/rep.types'
import { RepDialogContent } from '../RepDialogContent'

vi.mock('@tanstack/react-query', () => ({
	useQuery: () => ({ data: undefined }),
}))

vi.mock('~/modules/collections/api/collectionQueries', () => ({
	collectionQueries: {
		detail: () => ({
			queryKey: ['collection'],
			queryFn: async () => undefined,
		}),
	},
}))

vi.mock('~/modules/reps/api/cardQueries', () => ({
	cardQueries: {
		detail: () => ({
			queryKey: ['card'],
			queryFn: async () => undefined,
		}),
	},
}))

vi.mock('../RatingButtons', () => ({
	RatingButtons: () => <button type='button'>Rating</button>,
}))

vi.mock('../RepDatePicker', () => ({
	RepDatePicker: () => (
		<button aria-label='Rep date' type='button'>
			Date
		</button>
	),
}))

vi.mock('../RepDialogBreadcrumbs', () => ({
	RepDialogBreadcrumbs: ({ onNavigate }: { onNavigate: () => void }) => (
		<button onClick={onNavigate} type='button'>
			Breadcrumb link
		</button>
	),
}))

vi.mock('../RepStrength', () => ({
	RepStrength: () => <span>Strength</span>,
}))

const baseReview = {
	_creationTime: 0,
	_id: 'rep-1' as Id<'reps'>,
	date: '2026-08-25',
	guess: 'A guess',
	ownerId: 'user-1',
	rating: 'good',
	cardId: 'card-1' as Id<'cards'>,
	stabilityAfter: 15,
} as Rep

function RepDialogContentHarness({
	onDelete,
	rep = baseReview,
}: {
	onDelete: () => void
	rep?: Rep
}) {
	const [isOpen, setIsOpen] = useState(true)
	const guessField = {
		flush: vi.fn(),
		onChange: vi.fn(),
		setValue: vi.fn(),
		value: rep.guess,
	}

	return (
		<>
			<button onClick={() => setIsOpen(true)} type='button'>
				Open rep
			</button>
			<Dialog open={isOpen} onOpenChange={setIsOpen}>
				<RepDialogContent
					guessField={guessField}
					isOpen={isOpen}
					onClose={() => setIsOpen(false)}
					onDelete={onDelete}
					onSetDate={vi.fn<(value: DateString | null) => void>()}
					onSetRating={vi.fn()}
					rep={rep}
				/>
			</Dialog>
		</>
	)
}

describe('RepDialogContent', () => {
	it('toggles the same mounted editor and keeps focus on the window control', async () => {
		const user = userEvent.setup()

		render(<RepDialogContentHarness onDelete={vi.fn()} />)

		const guess = screen.getByRole('textbox', {
			name: 'Guess',
		})
		const expand = screen.getByRole('button', { name: 'Expand rep' })

		expect(expand).toHaveAttribute('aria-expanded', 'false')
		await user.click(expand)

		expect(
			screen.getByRole('button', { name: 'Collapse rep' }),
		).toHaveFocus()
		expect(
			screen.getByRole('button', { name: 'Collapse rep' }),
		).toHaveAttribute('aria-expanded', 'true')
		expect(screen.getByRole('textbox', { name: 'Guess' })).toBe(guess)
	})

	it('keeps delete in the footer actions menu', async () => {
		const user = userEvent.setup()
		const onDelete = vi.fn()

		render(<RepDialogContentHarness onDelete={onDelete} />)

		await user.click(screen.getByRole('button', { name: 'Rep actions' }))
		await user.click(screen.getByRole('menuitem', { name: 'Delete' }))

		expect(onDelete).toHaveBeenCalledOnce()
	})

	it('resets expansion after close and reopen', async () => {
		const user = userEvent.setup()

		render(<RepDialogContentHarness onDelete={vi.fn()} />)

		await user.click(screen.getByRole('button', { name: 'Expand rep' }))
		await user.click(screen.getByRole('button', { name: 'Close rep' }))

		await user.click(screen.getByRole('button', { name: 'Open rep' }))

		expect(
			screen.getByRole('button', { name: 'Expand rep' }),
		).toHaveAttribute('aria-expanded', 'false')
	})

	it('closes when a breadcrumb navigates', async () => {
		const user = userEvent.setup()

		render(<RepDialogContentHarness onDelete={vi.fn()} />)

		await user.click(
			screen.getByRole('button', { name: 'Breadcrumb link' }),
		)

		await waitFor(() =>
			expect(
				screen.queryByRole('textbox', { name: 'Guess' }),
			).not.toBeInTheDocument(),
		)
	})

	it('shows strength when the rep has one', () => {
		render(<RepDialogContentHarness onDelete={vi.fn()} />)

		expect(screen.getByText('Strength')).toBeInTheDocument()
	})

	it('omits strength when the rep has none', () => {
		render(
			<RepDialogContentHarness
				onDelete={vi.fn()}
				rep={{
					...baseReview,
					stabilityAfter: undefined,
				}}
			/>,
		)

		expect(screen.queryByText('Strength')).not.toBeInTheDocument()
	})
})
