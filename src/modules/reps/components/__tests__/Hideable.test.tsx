import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Hideable } from '../Hideable'

describe('Hideable', () => {
	it('keeps hidden content in place but out of reach', () => {
		const { rerender } = render(<Hideable hidden>Answer</Hideable>)
		const content = screen.getByText('Answer')

		expect(content).toHaveAttribute('aria-hidden', 'true')
		expect(content).toHaveAttribute('inert')

		rerender(<Hideable hidden={false}>Answer</Hideable>)
		expect(content).not.toHaveAttribute('aria-hidden')
		expect(content).not.toHaveAttribute('inert')
	})
})
