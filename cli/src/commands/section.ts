import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { CliError, usageError } from '../output/errors'
import { renderRow, renderRows } from '../output/render'
import { SECTION_FIELDS, sectionRecord } from '../service/records'
import { resolveCollection } from '../service/resolver'
import type { Context, Group } from './command'
import {
	DELETE_OPTIONS,
	DELETE_USAGE,
	forceRequired,
	isDryRun,
	isForced,
	printPreview,
} from './deletion'
import { parsePlacement, PLACEMENT, requireIds } from './options'

async function resolveCollectionId(
	ctx: Context,
	ref: string | undefined,
	flagName: string,
	parentRef?: string,
): Promise<Id<'collections'>> {
	if (ref === undefined || ref === '') {
		throw usageError(`--${flagName} is required`)
	}
	const collections = await ctx.client.query(api.collections.list, {})
	return resolveCollection(collections, ref, parentRef, '--parent')._id
}

export const section: Group = {
	name: 'section',
	summary:
		'List, create, rename, reorder, move, convert, or delete sections.',
	commands: [
		{
			name: 'list',
			summary: 'List sections in a collection.',
			usage: '--in <collection> [--parent <parent>]',
			options: {
				in: { type: 'string' },
				parent: { type: 'string' },
			},
			fields: SECTION_FIELDS,
			run: async (ctx, { values, positionals }) => {
				if (positionals.length > 0) {
					throw usageError(
						'section list takes no positional arguments',
					)
				}
				const collectionId = await resolveCollectionId(
					ctx,
					values.in as string | undefined,
					'in',
					values.parent as string | undefined,
				)
				const sections = await ctx.client.query(
					api.sections.listByCollection,
					{ collectionId },
				)
				ctx.io.stdout(
					renderRows(
						sections.map(sectionRecord),
						ctx.fields,
						ctx.format,
					),
				)
			},
		},
		{
			name: 'create',
			summary: 'Create a section in a collection.',
			usage: '<title> --in <collection> [--parent <parent>] [--after <id> | --first]',
			options: {
				in: { type: 'string' },
				parent: { type: 'string' },
				...PLACEMENT,
			},
			run: async (ctx, { values, positionals }) => {
				if (positionals.length !== 1) {
					throw usageError('Give one section title')
				}
				const title = positionals[0]!
				const collectionId = await resolveCollectionId(
					ctx,
					values.in as string | undefined,
					'in',
					values.parent as string | undefined,
				)
				let afterId = parsePlacement(values, false) as
					| Id<'sections'>
					| null
					| undefined
				if (afterId === undefined) {
					// Default: append to the bottom of the collection's sections.
					const existing = await ctx.client.query(
						api.sections.listByCollection,
						{ collectionId },
					)
					afterId = existing.at(-1)?._id ?? null
				}
				const id = await ctx.client.mutation(api.sections.create, {
					collectionId,
					title,
					afterId,
				})
				ctx.io.stdout(renderRow({ id }, ['id'], ctx.format))
			},
		},
		{
			name: 'rename',
			summary: 'Rename a section.',
			usage: '<id> <title>',
			run: async (ctx, { positionals }) => {
				if (positionals.length !== 2) {
					throw usageError('Give <id> <title>')
				}
				const sectionId = positionals[0]! as Id<'sections'>
				const title = positionals[1]!
				await ctx.client.mutation(api.sections.update, {
					sectionId,
					title,
				})
				ctx.io.stdout(renderRow({ id: sectionId }, ['id'], ctx.format))
			},
		},
		{
			name: 'reorder',
			summary: 'Reorder sections within their collection.',
			usage: '<id...> (--after <id> | --first)',
			options: PLACEMENT,
			run: async (ctx, { values, positionals }) => {
				const sectionIds = requireIds(positionals, 'section') as Array<
					Id<'sections'>
				>
				const afterId = parsePlacement(
					values,
					true,
				) as Id<'sections'> | null
				await ctx.client.mutation(api.sections.move, {
					sectionIds,
					afterId,
				})
				ctx.io.stdout(
					renderRows(
						sectionIds.map(id => ({ id })),
						['id'],
						ctx.format,
					),
				)
			},
		},
		{
			name: 'move',
			summary: 'Move sections and their cards to another collection.',
			usage: '<id...> --to <collection> [--parent <parent>]',
			options: {
				to: { type: 'string' },
				parent: { type: 'string' },
			},
			run: async (ctx, { values, positionals }) => {
				const sectionIds = requireIds(positionals, 'section') as Array<
					Id<'sections'>
				>
				const collectionId = await resolveCollectionId(
					ctx,
					values.to as string | undefined,
					'to',
					values.parent as string | undefined,
				)
				await ctx.client.mutation(
					api.collectionItems.moveToCollection,
					{
						sectionIds,
						cardIds: [],
						collectionId,
					},
				)
				ctx.io.stdout(
					renderRows(
						sectionIds.map(id => ({ id })),
						['id'],
						ctx.format,
					),
				)
			},
		},
		{
			name: 'convert',
			summary: 'Convert sections into subcollections.',
			usage: '<id...>',
			run: async (ctx, { positionals }) => {
				const sectionIds = requireIds(positionals, 'section') as Array<
					Id<'sections'>
				>
				const collectionIds = await ctx.client.mutation(
					api.sections.convertToCollection,
					{ sectionIds },
				)
				ctx.io.stdout(
					renderRows(
						collectionIds.map(id => ({ id })),
						['id'],
						ctx.format,
					),
				)
			},
		},
		{
			name: 'delete',
			summary: 'Delete sections and their cards permanently.',
			usage: `<id...> [--in <collection>] [--dry-run] [--force]\n\n${DELETE_USAGE}`,
			options: {
				in: { type: 'string' },
				parent: { type: 'string' },
				...DELETE_OPTIONS,
			},
			run: async (ctx, { values, positionals }) => {
				const uniqueIds = [
					...new Set(requireIds(positionals, 'section')),
				] as Array<Id<'sections'>>
				const targetSet = new Set<string>(uniqueIds)

				// Find the owning collection(s) to count cards and reps before deleting.
				const collectionIds: Array<Id<'collections'>> = []
				const inFlag = values.in as string | undefined
				if (inFlag !== undefined) {
					collectionIds.push(
						await resolveCollectionId(
							ctx,
							inFlag,
							'in',
							values.parent as string | undefined,
						),
					)
				} else {
					const collections = await ctx.client.query(
						api.collections.list,
						{},
					)
					collectionIds.push(...collections.map(c => c._id))
				}

				const foundIds = new Set<string>()
				const matchedCollections = new Set<Id<'collections'>>()
				for (const collectionId of collectionIds) {
					const sections = await ctx.client.query(
						api.sections.listByCollection,
						{ collectionId },
					)
					for (const s of sections) {
						if (targetSet.has(s._id)) {
							foundIds.add(s._id)
							matchedCollections.add(collectionId)
						}
					}
					if (foundIds.size === targetSet.size) break
				}

				for (const id of uniqueIds) {
					if (!foundIds.has(id)) {
						throw new CliError(
							'not_found',
							`Section not found: ${id}`,
						)
					}
				}

				let cards = 0
				let reps = 0
				for (const collectionId of matchedCollections) {
					const list = await ctx.client.query(
						api.cards.listByCollection,
						{ collectionId },
					)
					for (const c of list) {
						if (
							c.sectionId !== undefined &&
							targetSet.has(c.sectionId)
						) {
							cards++
							reps += c.repCount
						}
					}
				}

				if (isDryRun(values)) {
					printPreview(ctx, {
						sections: uniqueIds.length,
						cards,
						reps,
					})
					return
				}
				if (reps > 0 && !isForced(values)) throw forceRequired(reps)

				await ctx.client.mutation(api.collectionItems.remove, {
					sectionIds: uniqueIds,
					cardIds: [],
				})
				ctx.io.stdout(
					renderRows(
						uniqueIds.map(id => ({ deleted: id })),
						['deleted'],
						ctx.format,
					),
				)
			},
		},
	],
}
