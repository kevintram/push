import { v } from 'convex/values'

import { authedMutation, authedQuery } from './functions'
import * as Cards from './model/cards'
import {
	cardBatchPatch,
	cardCreate,
	cardMove,
	cardPatch,
	cardRead,
	cardsCreateMany,
	cardSearchResult,
} from './validators/cards'

export const listByCollection = authedQuery({
	args: {
		collectionId: v.id('collections'),
	},
	returns: v.array(cardRead),
	handler: async (ctx, args) => {
		return await Cards.listByCollection(ctx, ctx.userId, args.collectionId)
	},
})

export const listFlagged = authedQuery({
	args: {},
	returns: v.array(cardRead),
	handler: async ctx => {
		return await Cards.listFlagged(ctx, ctx.userId)
	},
})

export const get = authedQuery({
	args: {
		cardId: v.id('cards'),
	},
	returns: cardRead,
	handler: async (ctx, args) => {
		return await Cards.get(ctx, ctx.userId, args.cardId)
	},
})

export const search = authedQuery({
	args: {
		query: v.string(),
	},
	returns: v.array(cardSearchResult),
	handler: async (ctx, args) => {
		return await Cards.search(ctx, ctx.userId, args.query)
	},
})

export const create = authedMutation({
	args: cardCreate.fields,
	returns: v.id('cards'),
	handler: async (ctx, args) => {
		return await Cards.create(ctx, ctx.userId, args)
	},
})

export const createMany = authedMutation({
	args: cardsCreateMany.fields,
	returns: v.array(v.id('cards')),
	handler: async (ctx, args) => {
		return await Cards.createMany(ctx, ctx.userId, args)
	},
})

export const update = authedMutation({
	args: {
		cardId: v.id('cards'),
		...cardPatch.fields,
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { cardId, ...patch } = args

		await Cards.update(ctx, ctx.userId, cardId, patch)
	},
})

export const updateMany = authedMutation({
	args: {
		cardIds: v.array(v.id('cards')),
		...cardBatchPatch.fields,
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { cardIds, ...patch } = args

		await Cards.updateMany(ctx, ctx.userId, cardIds, patch)
	},
})

// Like `updateMany`, but with a patch per card, such as each card's own
// previous flag time when undoing an unflag.
export const updateEach = authedMutation({
	args: {
		patches: v.array(
			v.object({ cardId: v.id('cards'), ...cardBatchPatch.fields }),
		),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		await Cards.updateEach(ctx, ctx.userId, args.patches)
	},
})

export const move = authedMutation({
	args: {
		cardIds: v.array(v.id('cards')),
		...cardMove.fields,
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { cardIds, ...placement } = args

		await Cards.move(ctx, ctx.userId, cardIds, placement)
	},
})

/* AKA delete (we don't use `delete` because it's a reserved JS keyword) */
export const remove = authedMutation({
	args: {
		cardIds: v.array(v.id('cards')),
	},
	returns: v.array(cardRead),
	handler: async (ctx, args) => {
		return await Cards.remove(ctx, ctx.userId, args.cardIds)
	},
})
