/*
 * Every failure `push` reports. The code is lowercase snake_case, matching
 * Convex's structured errors; the exit code groups codes the way a shell
 * cares about them.
 */

/** Exit codes: ok, a business failure or conflict, signed out, bad usage. */
export const EXIT = { ok: 0, failure: 1, signedOut: 2, usage: 64 } as const

export class CliError extends Error {
	readonly code: string

	constructor(code: string, message: string) {
		super(message)
		this.code = code
	}

	get exitCode(): number {
		if (this.code === 'usage') return EXIT.usage
		if (this.code === 'signed_out') return EXIT.signedOut
		return EXIT.failure
	}
}

export function usageError(message: string): CliError {
	return new CliError('usage', message)
}

/** The line `push` writes to stderr for a failure. */
export function errorLine(error: CliError, profile: string | null) {
	return `${JSON.stringify({
		error: { code: error.code, message: error.message, profile },
	})}\n`
}

/**
 * A JSON line on stderr for output that succeeded but is incomplete, so
 * scripts reading stdout still get clean rows.
 */
export function warningLine(code: string, message: string) {
	return `${JSON.stringify({ warning: { code, message } })}\n`
}
