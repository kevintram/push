import { v } from 'convex/values'

import { authedQuery } from './functions'
import * as Due from './model/due'
import { cardRead } from './validators/cards'
import { dueFilters } from './validators/due'

export const list = authedQuery({
	args: dueFilters.fields,
	returns: v.array(cardRead),
	handler: async (ctx, args) => {
		return await Due.list(ctx, ctx.userId, args)
	},
})
