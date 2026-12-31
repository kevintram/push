import { v } from 'convex/values'

import { authedQuery } from './functions'

export const get = authedQuery({
	args: {},
	returns: v.object({
		userId: v.string(),
		email: v.union(v.string(), v.null()),
	}),
	handler: async ctx => {
		const identity = await ctx.auth.getUserIdentity()
		return {
			userId: ctx.userId,
			email: identity?.email ?? null,
		}
	},
})
