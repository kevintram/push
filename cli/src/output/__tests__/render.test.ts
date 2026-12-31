import { describe, expect, it } from 'vitest'

import { CliError, errorLine, EXIT } from '../errors'
import { selectFields } from '../fields'
import { parseFormat, renderCount, renderRow, renderRows } from '../render'

describe('output formatting & errors', () => {
	it('maps exit codes for ok, failure, signed_out, and usage', () => {
		expect(new CliError('usage', 'bad').exitCode).toBe(EXIT.usage)
		expect(new CliError('signed_out', 'nope').exitCode).toBe(EXIT.signedOut)
		expect(new CliError('not_found', 'missing').exitCode).toBe(EXIT.failure)
		expect(
			JSON.parse(errorLine(new CliError('not_found', 'Card not found'), 'dev')),
		).toEqual({
			error: {
				code: 'not_found',
				message: 'Card not found',
				profile: 'dev',
			},
		})
	})

	it('renders tsv, csv, json, and counts', () => {
		const rows = [
			{ id: '1', prompt: 'Hello\tworld\nline2', tags: ['a,b', 'c'] },
		]
		expect(renderRows(rows, ['id', 'prompt'], 'tsv')).toBe(
			'1\tHello\\tworld\\nline2\n',
		)
		expect(renderRows(rows, ['id', 'prompt'], 'csv')).toBe(
			'id,prompt\r\n1,"Hello\tworld\nline2"\r\n',
		)
		expect(JSON.parse(renderRow(rows[0]!, ['id', 'missing'], 'json'))).toEqual({
			id: '1',
			missing: null,
		})
		expect(renderCount(3, 'tsv')).toBe('3\n')
		expect(renderCount(3, 'json')).toBe('{"count":3}\n')
		expect(renderCount(3, 'csv')).toBe('count\r\n3\r\n')
	})

	it('validates --format and --fields', () => {
		expect(parseFormat(undefined)).toBe('tsv')
		expect(() => parseFormat('xml')).toThrow(/Unknown format/)
		const set = { defaults: ['id'], all: ['id', 'prompt', 'answer'] }
		expect(selectFields(undefined, set)).toEqual(['id'])
		expect(selectFields('all', set)).toEqual(['id', 'prompt', 'answer'])
		expect(selectFields('prompt,id,prompt', set)).toEqual(['prompt', 'id'])
		expect(() => selectFields('nope', set)).toThrow(/Unknown field/)
	})
})
