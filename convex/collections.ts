import { v } from 'convex/values'

import { authedMutation, authedQuery } from './functions'
import * as CollectionRemoval from './model/collectionRemoval'
import * as Collections from './model/collections'
import {
	collectionCreate,
	collectionDetail,
	collectionListItem,
	collectionPatch,
	collectionRead,
	collectionSearchResult,
} from './validators/collections'

export const list = authedQuery({
	args: {},
	returns: v.array(collectionListItem),
	handler: async ctx => {
		return await Collections.list(ctx, ctx.userId)
	},
})

export const listChildren = authedQuery({
	args: {
		collectionId: v.id('collections'),
	},
	returns: v.array(collectionRead),
	handler: async (ctx, args) => {
		return await Collections.listChildren(
			ctx,
			ctx.userId,
			args.collectionId,
		)
	},
})

export const get = authedQuery({
	args: {
		collectionId: v.id('collections'),
		// Required rather than defaulted: an omitted arg and an explicit
		// `false` are distinct Convex cache keys for identical data.
		expandPath: v.boolean(),
	},
	returns: collectionDetail,
	handler: async (ctx, args) => {
		return await Collections.get(
			ctx,
			ctx.userId,
			args.collectionId,
			args.expandPath,
		)
	},
})

export const search = authedQuery({
	args: {
		query: v.string(),
	},
	returns: v.array(collectionSearchResult),
	handler: async (ctx, args) => {
		return await Collections.search(ctx, ctx.userId, args.query)
	},
})

export const create = authedMutation({
	args: collectionCreate.fields,
	returns: v.id('collections'),
	handler: async (ctx, args) => {
		return await Collections.create(ctx, ctx.userId, args)
	},
})

export const update = authedMutation({
	args: {
		collectionId: v.id('collections'),
		...collectionPatch.fields,
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { collectionId, ...patch } = args

		await Collections.update(ctx, ctx.userId, collectionId, patch)
	},
})

/* AKA delete (we don't use `delete` because it's a reserved JS keyword) */
export const remove = authedMutation({
	args: {
		collectionId: v.id('collections'),
	},
	returns: collectionRead,
	handler: async (ctx, args) => {
		return await CollectionRemoval.remove(
			ctx,
			ctx.userId,
			args.collectionId,
		)
	},
})
