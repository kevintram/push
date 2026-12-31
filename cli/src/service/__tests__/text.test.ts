import { describe, expect, it } from 'vitest'

import { parseCardsJsonl } from '../text'

describe('parseCardsJsonl', () => {
	it('parses valid lines and skips blank lines', () => {
		const raw = [
			'{"prompt":"Q1","answer":"A1"}',
			'',
			'   ',
			'{"prompt":"Q2","answer":"A2"}\r',
		].join('\n')
		expect(parseCardsJsonl(raw)).toEqual([
			{ prompt: 'Q1', answer: 'A1' },
			{ prompt: 'Q2', answer: 'A2' },
		])
	})

	it('reports 1-based line numbers on invalid JSON or missing fields', () => {
		expect(() =>
			parseCardsJsonl('{"prompt":"Q1","answer":"A1"}\nnot json'),
		).toThrow(/Line 2: invalid JSON/)
		expect(() =>
			parseCardsJsonl('{"prompt":"Q1","answer":"A1"}\n{"prompt":"Q2"}'),
		).toThrow(/Line 2: "answer" must be a string/)
	})
})
