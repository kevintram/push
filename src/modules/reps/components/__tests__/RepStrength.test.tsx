import type { Id } from '@convex/_generated/dataModel'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { TooltipProvider } from '~/components/ui'

import type { Rep } from '../../types/rep.types'
import { RepStrength } from '../RepStrength'

function rep(overrides: Partial<Rep> = {}): Rep {
	return {
		_creationTime: 0,
		_id: 'rep-1' as Id<'reps'>,
		cardId: 'card-1' as Id<'cards'>,
		description: '',
		notes: '',
		ownerId: 'user-1',
		rating: 'good',
		stabilityAfter: 130.4,
		stabilityBefore: 122,
		...overrides,
	} as Rep
}

function renderStrength(value: Rep) {
	render(
		<TooltipProvider delay={0}>
			<RepStrength rep={value} />
		</TooltipProvider>,
	)
}

describe('RepStrength', () => {
	it('shows the strength, its change, and an explanation', async () => {
		const user = userEvent.setup()
		renderStrength(rep())

		expect(screen.getByText('+8d')).toBeInTheDocument()
		await user.hover(screen.getByText('4mo'))

		expect(await screen.findByRole('tooltip')).toHaveTextContent(
			'Estimated to remember for 4 months',
		)
	})

	it('shows a lost strength with a minus sign', () => {
		renderStrength(rep({ stabilityAfter: 240, stabilityBefore: 248 }))

		expect(screen.getByText('−8d')).toBeInTheDocument()
	})

	it('marks the first rep of a card as new', () => {
		renderStrength(rep({ stabilityAfter: 4, stabilityBefore: undefined }))

		expect(screen.getByText('4d')).toBeInTheDocument()
		expect(screen.getByText('new')).toBeInTheDocument()
	})

	it('shows a dash without a strength', () => {
		renderStrength(
			rep({
				stabilityAfter: undefined,
				stabilityBefore: undefined,
			}),
		)

		expect(screen.getByText('—')).toBeInTheDocument()
	})
})
