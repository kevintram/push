import { ConvexError } from 'convex/values'

import type { MutationCtx, QueryCtx } from '../_generated/server'

export async function requireIdentity(ctx: QueryCtx | MutationCtx) {
	const identity = await ctx.auth.getUserIdentity()

	if (!identity) {
		throw new ConvexError({
			code: 'signed_out',
			message: "You've been signed out",
		})
	}

	return identity
}
