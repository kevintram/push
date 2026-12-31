import { ConvexError } from 'convex/values'

export type ErrorCode =
	| 'signed_out'
	| 'not_found'
	| 'invalid_input'
	| 'unavailable'

export type CodedError = {
	code: ErrorCode
	message: string
}

export function convexError(
	code: ErrorCode,
	message: string,
): ConvexError<CodedError> {
	return new ConvexError({ code, message })
}
