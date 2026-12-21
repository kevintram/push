import type { Id } from '@convex/_generated/dataModel'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { Rep } from '../../types/rep.types'
import { RepList } from '../RepList'

vi.mock('../Rep', () => ({
	Rep: ({ rep }: { rep: Rep }) => (
		<tr>
			<td>{rep.description}</td>
		</tr>
	),
}))

function rep(id: string, description: string): Rep {
	return {
		_creationTime: 0,
		_id: id as Id<'reps'>,
		cardId: 'card-1' as Id<'cards'>,
		description,
		notes: '',
		ownerId: 'user-1',
	} as Rep
}

describe('RepList', () => {
	it('renders a row for each rep', () => {
		render(
			<RepList
				reps={[
					rep('rep-1', 'Explain the Krebs cycle.'),
					rep('rep-2', 'Describe ATP synthesis.'),
				]}
			/>,
		)

		const [, ...rows] = screen.getAllByRole('row')
		expect(rows.map(row => row.textContent)).toEqual([
			'Explain the Krebs cycle.',
			'Describe ATP synthesis.',
		])
	})

	it('names every column', () => {
		render(<RepList reps={[rep('rep-1', 'A rep')]} />)

		expect(
			screen.getAllByRole('columnheader').map(cell => cell.textContent),
		).toEqual([
			'Rating',
			'Description',
			'Notes',
			'Date',
			'Strength',
			'Actions',
		])
	})
})
