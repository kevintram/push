import { usageError } from './errors'

/*
 * TSV for people and pipes (no header, one record a line, like prac),
 * CSV for spreadsheets (RFC 4180, with a header row) and JSON for agents
 * (an array for many, an object for one).
 */

export type Format = 'tsv' | 'csv' | 'json'

export const FORMATS: ReadonlyArray<Format> = ['tsv', 'csv', 'json']

export function parseFormat(value: string | undefined): Format {
	if (value === undefined) return 'tsv'
	if ((FORMATS as ReadonlyArray<string>).includes(value)) {
		return value as Format
	}
	throw usageError(
		`Unknown format "${value}". Formats: ${FORMATS.join(', ')}`,
	)
}

export type Row = Record<string, unknown>

function pick(row: Row, fields: ReadonlyArray<string>): Row {
	return Object.fromEntries(fields.map(field => [field, row[field] ?? null]))
}

function escape(text: string): string {
	return text
		.replaceAll('\\', '\\\\')
		.replaceAll('\t', '\\t')
		.replaceAll('\n', '\\n')
		.replaceAll('\r', '\\r')
}

function isScalar(value: unknown): value is string | number | boolean {
	return ['string', 'number', 'boolean'].includes(typeof value)
}

/**
 * One TSV cell, with tabs, newlines and backslashes escaped. A list of
 * scalars is comma-joined, escaping commas inside items (`a\,b`); anything
 * else structured is JSON.
 */
function cell(value: unknown): string {
	if (value === null || value === undefined) return ''
	if (isScalar(value)) return escape(String(value))
	if (Array.isArray(value) && value.every(isScalar)) {
		return value
			.map(item => escape(String(item)).replaceAll(',', '\\,'))
			.join(',')
	}
	return escape(JSON.stringify(value))
}

/**
 * One CSV field: quoted when it holds a comma, quote or line break, with
 * quotes doubled. Lists join as in TSV, `\\` and `,` escaped; structures
 * are JSON.
 */
function csvField(value: unknown): string {
	let text: string
	if (value === null || value === undefined) text = ''
	else if (isScalar(value)) text = String(value)
	else if (Array.isArray(value) && value.every(isScalar)) {
		text = value
			.map(item =>
				String(item).replaceAll('\\', '\\\\').replaceAll(',', '\\,'),
			)
			.join(',')
	} else text = JSON.stringify(value)
	return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function csvLine(fields: ReadonlyArray<unknown>): string {
	return `${fields.map(csvField).join(',')}\r\n`
}

export function renderRows(
	rows: ReadonlyArray<Row>,
	fields: ReadonlyArray<string>,
	format: Format,
): string {
	if (format === 'json') {
		return `${JSON.stringify(rows.map(row => pick(row, fields)))}\n`
	}
	if (format === 'csv') {
		return (
			csvLine(fields) +
			rows.map(row => csvLine(fields.map(field => row[field]))).join('')
		)
	}
	return rows
		.map(row => `${fields.map(field => cell(row[field])).join('\t')}\n`)
		.join('')
}

export function renderRow(
	row: Row,
	fields: ReadonlyArray<string>,
	format: Format,
): string {
	if (format === 'json') return `${JSON.stringify(pick(row, fields))}\n`
	return renderRows([row], fields, format)
}

export function renderCount(count: number, format: Format): string {
	if (format === 'json') return `${JSON.stringify({ count })}\n`
	if (format === 'csv') return csvLine(['count']) + csvLine([count])
	return `${count}\n`
}
