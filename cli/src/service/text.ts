import type { Io } from '../io'
import { CliError, usageError } from '../output/errors'

/*
 * Text inputs for CLI flags and bulk JSONL card creation.
 * "-" reads stdin byte-for-byte; only one flag per command may use "-".
 */

export async function readTextValue(
	io: Io,
	value: string | undefined,
	stdinUsed: { value: boolean },
): Promise<string | undefined> {
	if (value === undefined) return undefined
	if (value !== '-') return value
	if (stdinUsed.value) {
		throw usageError('Only one flag can read from stdin ("-")')
	}
	stdinUsed.value = true
	return await io.readStdin()
}

export type CardJsonlItem = {
	prompt: string
	answer: string
}

/**
 * Parses a JSONL stream where each non-empty line is `{"prompt": "...", "answer": "..."}`.
 * Any invalid line fails the whole file and names the 1-based line number.
 */
export function parseCardsJsonl(text: string): Array<CardJsonlItem> {
	const items: Array<CardJsonlItem> = []
	const lines = text.split('\n')
	for (let i = 0; i < lines.length; i++) {
		const raw = lines[i]!.replace(/\r$/, '')
		if (raw.trim() === '') continue
		const lineNumber = i + 1
		let parsed: unknown
		try {
			parsed = JSON.parse(raw)
		} catch {
			throw new CliError(
				'invalid_input',
				`Line ${lineNumber}: invalid JSON`,
			)
		}
		if (
			typeof parsed !== 'object' ||
			parsed === null ||
			Array.isArray(parsed)
		) {
			throw new CliError(
				'invalid_input',
				`Line ${lineNumber}: expected a JSON object with "prompt" and "answer"`,
			)
		}
		const record = parsed as Record<string, unknown>
		if (typeof record.prompt !== 'string') {
			throw new CliError(
				'invalid_input',
				`Line ${lineNumber}: "prompt" must be a string`,
			)
		}
		if (typeof record.answer !== 'string') {
			throw new CliError(
				'invalid_input',
				`Line ${lineNumber}: "answer" must be a string`,
			)
		}
		items.push({ prompt: record.prompt, answer: record.answer })
	}
	return items
}
