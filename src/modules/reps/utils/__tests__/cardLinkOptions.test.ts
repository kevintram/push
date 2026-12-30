import { describe, expect, it } from 'vitest'

import { isCardLink } from '../cardLinkOptions'

describe('isCardLink', () => {
	it('matches only a collection address that names a card', () => {
		const card = { card: 'card1' }

		expect(isCardLink({ pathname: '/collection/c1', search: card })).toBe(
			true,
		)
		expect(isCardLink({ pathname: '/collection/c1', search: {} })).toBe(
			false,
		)
		expect(isCardLink({ pathname: '/review/due', search: card })).toBe(
			false,
		)
	})
})
