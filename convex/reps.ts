import { v } from 'convex/values'

import { mutation, query } from './_generated/server'
import { requireIdentity } from './model/auth'
import * as Reps from './model/reps'
import { repCreate, repCreated, repPatch, repRead } from './validators/reps'

export const listByCard = query({
	args: {
		cardId: v.id('cards'),
	},
	returns: v.array(repRead),
	handler: async (ctx, args) => {
		const { subject: userId } = await requireIdentity(ctx)

		return await Reps.listByCard(ctx, userId, args.cardId)
	},
})

export const get = query({
	args: {
		repId: v.id('reps'),
	},
	returns: repRead,
	handler: async (ctx, args) => {
		const { subject: userId } = await requireIdentity(ctx)

		return await Reps.get(ctx, userId, args.repId)
	},
})

export const create = mutation({
	args: repCreate.fields,
	returns: repCreated,
	handler: async (ctx, args) => {
		const { subject: userId } = await requireIdentity(ctx)

		return await Reps.create(ctx, userId, args)
	},
})

export const update = mutation({
	args: {
		repId: v.id('reps'),
		...repPatch.fields,
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { subject: userId } = await requireIdentity(ctx)
		const { repId, ...patch } = args

		await Reps.update(ctx, userId, repId, patch)
	},
})

/* AKA delete (we don't use `delete` because it's a reserved JS keyword) */
export const remove = mutation({
	args: {
		repId: v.id('reps'),
	},
	returns: repRead,
	handler: async (ctx, args) => {
		const { subject: userId } = await requireIdentity(ctx)

		return await Reps.remove(ctx, userId, args.repId)
	},
})
