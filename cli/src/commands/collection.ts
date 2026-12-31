import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { usageError } from '../output/errors'
import { renderRow, renderRows } from '../output/render'
import {
	COLLECTION_FIELDS,
	collectionDetailRecord,
	collectionListRecord,
} from '../service/records'
import { indexCollections, resolveCollection } from '../service/resolver'
import { readTextValue } from '../service/text'
import type { Group } from './command'
import {
	DELETE_OPTIONS,
	DELETE_USAGE,
	forceRequired,
	isDryRun,
	isForced,
	printPreview,
} from './deletion'
import { requireOne } from './options'

export const collection: Group = {
	name: 'collection',
	summary: 'List, show, create, edit, move, or delete collections.',
	commands: [
		{
			name: 'list',
			summary: 'List collections.',
			usage: '[--in <collection> | --root]',
			options: {
				in: { type: 'string' },
				root: { type: 'boolean' },
			},
			fields: COLLECTION_FIELDS,
			run: async (ctx, { values, positionals }) => {
				if (positionals.length > 0) {
					throw usageError(
						'collection list takes no positional arguments',
					)
				}
				const inFlag = values.in as string | undefined
				const rootFlag = values.root === true
				if (inFlag !== undefined && rootFlag) {
					throw usageError('Give --in or --root, not both')
				}
				const collections = await ctx.client.query(
					api.collections.list,
					{},
				)
				const byId = indexCollections(collections)
				let filtered = collections
				if (rootFlag) {
					filtered = collections.filter(c => c.parentId === undefined)
				} else if (inFlag !== undefined) {
					const parent = resolveCollection(collections, inFlag)
					filtered = collections.filter(
						c => c.parentId === parent._id,
					)
				}
				ctx.io.stdout(
					renderRows(
						filtered.map(c => collectionListRecord(c, byId)),
						ctx.fields,
						ctx.format,
					),
				)
			},
		},
		{
			name: 'show',
			summary: 'Show one collection.',
			usage: '<collection> [--in <parent>]',
			options: {
				in: { type: 'string' },
			},
			fields: COLLECTION_FIELDS,
			run: async (ctx, { values, positionals }) => {
				const ref = requireOne(positionals, 'collection')
				const collections = await ctx.client.query(
					api.collections.list,
					{},
				)
				const target = resolveCollection(
					collections,
					ref,
					values.in as string | undefined,
				)
				const detail = await ctx.client.query(api.collections.get, {
					collectionId: target._id,
					expandPath: true,
				})
				ctx.io.stdout(
					renderRow(
						collectionDetailRecord(detail, target.totalCardCount),
						ctx.fields,
						ctx.format,
					),
				)
			},
		},
		{
			name: 'create',
			summary: 'Create a collection.',
			usage: '<title> [--description <text|->] [--in <parent>]',
			options: {
				description: { type: 'string' },
				in: { type: 'string' },
			},
			run: async (ctx, { values, positionals }) => {
				const title = requireOne(positionals, 'title')
				const parentFlag = values.in as string | undefined
				let parentId: Id<'collections'> | undefined
				if (parentFlag !== undefined) {
					const collections = await ctx.client.query(
						api.collections.list,
						{},
					)
					parentId = resolveCollection(collections, parentFlag)._id
				}
				const stdinUsed = { value: false }
				const description = await readTextValue(
					ctx.io,
					values.description as string | undefined,
					stdinUsed,
				)
				const id = await ctx.client.mutation(api.collections.create, {
					title,
					...(description !== undefined && { description }),
					...(parentId !== undefined && { parentId }),
				})
				ctx.io.stdout(renderRow({ id }, ['id'], ctx.format))
			},
		},
		{
			name: 'edit',
			summary: 'Edit a collection title or description.',
			usage: '<collection> [--in <parent>] [--title <title>] [--description <text|->]',
			options: {
				in: { type: 'string' },
				title: { type: 'string' },
				description: { type: 'string' },
			},
			run: async (ctx, { values, positionals }) => {
				const ref = requireOne(positionals, 'collection')
				const title = values.title as string | undefined
				const stdinUsed = { value: false }
				const description = await readTextValue(
					ctx.io,
					values.description as string | undefined,
					stdinUsed,
				)
				if (title === undefined && description === undefined) {
					throw usageError('Give --title and/or --description')
				}
				const collections = await ctx.client.query(
					api.collections.list,
					{},
				)
				const target = resolveCollection(
					collections,
					ref,
					values.in as string | undefined,
				)
				await ctx.client.mutation(api.collections.update, {
					collectionId: target._id,
					...(title !== undefined && { title }),
					...(description !== undefined && { description }),
				})
				ctx.io.stdout(renderRow({ id: target._id }, ['id'], ctx.format))
			},
		},
		{
			name: 'move',
			summary: 'Move a collection under another parent or to the root.',
			usage: '<collection> [--in <parent>] --to <parent>|root',
			options: {
				in: { type: 'string' },
				to: { type: 'string' },
			},
			run: async (ctx, { values, positionals }) => {
				const ref = requireOne(positionals, 'collection')
				const to = values.to as string | undefined
				if (to === undefined || to === '') {
					throw usageError('--to <parent>|root is required')
				}
				const collections = await ctx.client.query(
					api.collections.list,
					{},
				)
				const target = resolveCollection(
					collections,
					ref,
					values.in as string | undefined,
				)
				const parentId =
					to === 'root'
						? null
						: resolveCollection(collections, to)._id
				await ctx.client.mutation(api.collections.update, {
					collectionId: target._id,
					parentId,
				})
				ctx.io.stdout(renderRow({ id: target._id }, ['id'], ctx.format))
			},
		},
		{
			name: 'delete',
			summary:
				'Delete a collection and everything inside it permanently.',
			usage: `<collection> [--in <parent>] [--dry-run] [--force]\n\n${DELETE_USAGE}`,
			options: {
				in: { type: 'string' },
				...DELETE_OPTIONS,
			},
			run: async (ctx, { values, positionals }) => {
				const ref = requireOne(positionals, 'collection')
				const collections = await ctx.client.query(
					api.collections.list,
					{},
				)
				const target = resolveCollection(
					collections,
					ref,
					values.in as string | undefined,
				)
				const subtree = collections.filter(
					c => c._id === target._id || c.path.includes(target._id),
				)
				const cardLists = await Promise.all(
					subtree.map(c =>
						ctx.client.query(api.cards.listByCollection, {
							collectionId: c._id,
						}),
					),
				)
				const allCards = cardLists.flat()
				const reps = allCards.reduce((sum, c) => sum + c.repCount, 0)
				if (isDryRun(values)) {
					printPreview(ctx, {
						collections: subtree.length,
						cards: allCards.length,
						reps,
					})
					return
				}
				if (reps > 0 && !isForced(values)) throw forceRequired(reps)
				await ctx.client.mutation(api.collections.remove, {
					collectionId: target._id,
				})
				ctx.io.stdout(
					renderRow({ deleted: target._id }, ['deleted'], ctx.format),
				)
			},
		},
	],
}
