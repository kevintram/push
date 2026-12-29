import type { Id } from '@convex/_generated/dataModel'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '~/components/ui'

import type { Rep as RepModel } from '../../types/rep.types'
import { Rep } from '../Rep'

vi.mock('../../hooks/useRepActions', () => ({
	useRepActions: () => ({
		confirmDelete: vi.fn(),
		isDeleteDialogOpen: false,
		isDeleting: false,
		setDate: vi.fn(),
		setIsDeleteDialogOpen: vi.fn(),
		setRating: vi.fn(),
	}),
}))

vi.mock('../../hooks/useRepGuess', () => ({
	useRepGuess: ({ guess }: RepModel) => ({
		flush: vi.fn(),
		onChange: vi.fn(),
		value: guess,
	}),
}))

vi.mock('../RepDialogContent', () => ({
	RepDialogContent: ({ isOpen }: { isOpen: boolean }) =>
		isOpen ? <div role='dialog' /> : null,
}))

function rep(overrides: Partial<RepModel> = {}): RepModel {
	return {
		_creationTime: 0,
		_id: 'rep-1' as Id<'reps'>,
		cardId: 'card-1' as Id<'cards'>,
		date: '2026-10-13',
		guess: 'Rep cellular respiration.',
		ownerId: 'user-1',
		rating: 'good',
		stabilityAfter: 12,
		stabilityBefore: 4,
		...overrides,
	} as RepModel
}

function renderReview(value: RepModel) {
	render(
		<TooltipProvider delay={0}>
			<table>
				<tbody>
					<Rep rep={value} />
				</tbody>
			</table>
		</TooltipProvider>,
	)
}

// Happy DOM evaluates no container queries, so the date and strength
// render twice: in the details line for the stacked layout (first), and in
// their columns for the table (second). CSS shows one.
describe('Rep', () => {
	it('opens the rep from its guess', () => {
		renderReview(rep())

		expect(
			screen.getByRole('button', {
				name: 'Rep cellular respiration.',
			}),
		).toBeInTheDocument()
		expect(screen.getAllByText('12d')).toHaveLength(2)
	})

	// The date and strength sit above the row's trigger for their tooltips.
	it.each([
		['Oct 13', 'the stacked layout', 0],
		['Oct 13', 'the table', 1],
		['12d', 'the stacked layout', 0],
		['12d', 'the table', 1],
	])('opens the rep from %s in %s', async (text, _, index) => {
		renderReview(rep())

		await userEvent.click(screen.getAllByText(text)[index]!)

		expect(screen.getByRole('dialog')).toBeInTheDocument()
	})

	it('shows the date as read-only text', () => {
		renderReview(rep())

		for (const date of screen.getAllByText('Oct 13')) {
			expect(date).toHaveAttribute('datetime', '2026-10-13')
		}
		expect(
			screen.queryByRole('button', { name: /rep date/ }),
		).not.toBeInTheDocument()
	})

	it('gives screen readers the full date beside a short one', () => {
		renderReview(rep())

		for (const date of screen.getAllByText('Oct 13')) {
			expect(date.parentElement).toHaveTextContent('Oct 13, Oct 13, 2026')
		}
	})

	// Happy DOM evaluates no container queries, so this checks the table's
	// dash; the stacked layout hides it with CSS.
	it('names the row and hides the placeholder when there is no guess', () => {
		renderReview(rep({ guess: '  ' }))

		expect(
			screen.getByRole('button', { name: 'Open rep' }),
		).toBeInTheDocument()
		expect(screen.getByText('—')).toHaveAttribute('aria-hidden', 'true')
	})

	// Happy DOM evaluates no container queries, so this checks the dash is
	// still rendered for the table; the stacked layout hides it with CSS.
	it('keeps the strength dash for a rep without strength', () => {
		renderReview(rep({ stabilityAfter: undefined }))

		expect(screen.getByText('—', { exact: false })).toBeInTheDocument()
	})

	it('shows the full date on hover', async () => {
		renderReview(rep())

		await userEvent.hover(screen.getAllByText('Oct 13')[0]!)

		expect(
			await screen.findByText('Completed Oct 13, 2026'),
		).toBeInTheDocument()
	})
})
