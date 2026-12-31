import { v } from 'convex/values'

import { authedMutation, authedQuery } from './functions'
import * as Reps from './model/reps'
import { repCreate, repCreated, repPatch, repRead } from './validators/reps'

export const listByCard = authedQuery({
	args: {
		cardId: v.id('cards'),
	},
	returns: v.array(repRead),
	handler: async (ctx, args) => {
		return await Reps.listByCard(ctx, ctx.userId, args.cardId)
	},
})

export const get = authedQuery({
	args: {
		repId: v.id('reps'),
	},
	returns: repRead,
	handler: async (ctx, args) => {
		return await Reps.get(ctx, ctx.userId, args.repId)
	},
})

export const create = authedMutation({
	args: repCreate.fields,
	returns: repCreated,
	handler: async (ctx, args) => {
		return await Reps.create(ctx, ctx.userId, args)
	},
})

export const update = authedMutation({
	args: {
		repId: v.id('reps'),
		...repPatch.fields,
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { repId, ...patch } = args

		await Reps.update(ctx, ctx.userId, repId, patch)
	},
})

/* AKA delete (we don't use `delete` because it's a reserved JS keyword) */
export const remove = authedMutation({
	args: {
		repId: v.id('reps'),
	},
	returns: repRead,
	handler: async (ctx, args) => {
		return await Reps.remove(ctx, ctx.userId, args.repId)
	},
})
