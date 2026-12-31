import { v } from 'convex/values'

import { authedMutation, authedQuery } from './functions'
import * as SectionConversion from './model/sectionConversion'
import * as Sections from './model/sections'
import {
	sectionCreate,
	sectionMove,
	sectionPatch,
	sectionRead,
} from './validators/sections'

export const listByCollection = authedQuery({
	args: {
		collectionId: v.id('collections'),
	},
	returns: v.array(sectionRead),
	handler: async (ctx, args) => {
		return await Sections.listByCollection(
			ctx,
			ctx.userId,
			args.collectionId,
		)
	},
})

export const create = authedMutation({
	args: sectionCreate.fields,
	returns: v.id('sections'),
	handler: async (ctx, args) => {
		return await Sections.create(ctx, ctx.userId, args)
	},
})

export const update = authedMutation({
	args: {
		sectionId: v.id('sections'),
		...sectionPatch.fields,
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { sectionId, ...patch } = args

		await Sections.update(ctx, ctx.userId, sectionId, patch)
	},
})

export const move = authedMutation({
	args: {
		sectionIds: v.array(v.id('sections')),
		...sectionMove.fields,
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		await Sections.move(ctx, ctx.userId, args.sectionIds, args.afterId)
	},
})

export const convertToCollection = authedMutation({
	args: {
		sectionIds: v.array(v.id('sections')),
	},
	returns: v.array(v.id('collections')),
	handler: async (ctx, args) => {
		return await SectionConversion.convertToCollections(
			ctx,
			ctx.userId,
			args.sectionIds,
		)
	},
})
