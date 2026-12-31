import type { ActionCtx, MutationCtx, QueryCtx } from '../_generated/server'
import { convexError } from '../utils/errors'

export async function requireIdentity(ctx: QueryCtx | MutationCtx | ActionCtx) {
	const identity = await ctx.auth.getUserIdentity()

	if (!identity) {
		throw convexError('signed_out', "You've been signed out")
	}

	return identity
}
