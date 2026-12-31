import { ConvexError } from 'convex/values'

import type { ActionCtx, MutationCtx, QueryCtx } from '../_generated/server'

export async function requireIdentity(ctx: QueryCtx | MutationCtx | ActionCtx) {
	const identity = await ctx.auth.getUserIdentity()

	if (!identity) {
		throw new ConvexError({
			code: 'signed_out',
			message: "You've been signed out",
		})
	}

	return identity
}
