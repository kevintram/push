import { ConvexError } from 'convex/values'

/**
 * The message a failed request can show the user, if it has one. Only a
 * `ConvexError` carries one: Convex redacts every other server error in
 * production, and those messages are not written for users anyway.
 */
export function getErrorMessage(error: unknown): string | undefined {
	if (!(error instanceof ConvexError)) return undefined

	// Most are plain text. Those the app has to recognize are `{ code, message }`.
	const message = error.data?.message ?? error.data
	return typeof message === 'string' ? message : undefined
}

/** Whether Convex refused a request because it came without a session. */
export function isSignedOutError(error: unknown): boolean {
	return error instanceof ConvexError && error.data?.code === 'signed_out'
}
