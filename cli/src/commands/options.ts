import type { ParseArgsOptionsConfig } from 'node:util'

import { usageError } from '../output/errors'

/*
 * Flags several commands share, so they read the same everywhere.
 */

export const LIMIT = {
	limit: { type: 'string', short: 'n' },
} satisfies ParseArgsOptionsConfig

/** `-n`: a positive whole number, or no limit. */
export function parseLimit(value: unknown): number | undefined {
	if (value === undefined) return undefined
	const limit = Number(value)
	if (!Number.isInteger(limit) || limit < 1) {
		throw usageError(`-n must be a positive whole number: ${String(value)}`)
	}
	return limit
}

export function take<T>(items: Array<T>, limit: number | undefined): Array<T> {
	return limit === undefined ? items : items.slice(0, limit)
}

/** `--after <id>` or `--first`: where an item goes in its list. */
export const PLACEMENT = {
	after: { type: 'string' },
	first: { type: 'boolean' },
} satisfies ParseArgsOptionsConfig

/**
 * The `afterId` `--after`/`--first` ask for: an id, `null` for first, or
 * `undefined` when neither is given (`required` makes that an error).
 */
export function parsePlacement(
	values: Record<string, unknown>,
	required = false,
): string | null | undefined {
	const after = values.after as string | undefined
	if (after !== undefined && values.first) {
		throw usageError('Give --after or --first, not both')
	}
	if (after === '') throw usageError('--after needs an id')
	if (values.first) return null
	if (after === undefined && required) {
		throw usageError('Give --after <id> or --first')
	}
	return after
}

/** Requires at least one positional argument and returns them. */
export function requireIds(
	positionals: ReadonlyArray<string>,
	noun: string,
): Array<string> {
	if (positionals.length === 0) {
		throw usageError(`Give at least one ${noun} id`)
	}
	return [...positionals]
}

/** Requires exactly one positional argument and returns it. */
export function requireOne(
	positionals: ReadonlyArray<string>,
	label: string,
): string {
	if (positionals.length !== 1) {
		throw usageError(`Give one ${label}`)
	}
	return positionals[0]!
}
