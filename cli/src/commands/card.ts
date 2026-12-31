import { readFile } from 'node:fs/promises'

import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { MAX_CREATE_MANY } from '../../../convex/model/cards'
import { CliError, usageError } from '../output/errors'
import { renderCount, renderRow, renderRows } from '../output/render'
import { CARD_FIELDS, cardRecord } from '../service/records'
import {
	collectionPath,
	indexCollections,
	resolveCollection,
	resolveSection,
} from '../service/resolver'
import { parseCardsJsonl, readTextValue } from '../service/text'
import type { Context, Group } from './command'
import {
	DELETE_OPTIONS,
	DELETE_USAGE,
	forceRequired,
	isDryRun,
	isForced,
	printPreview,
} from './deletion'
import { parsePlacement, PLACEMENT, requireIds, requireOne } from './options'

async function resolveCollectionFromFlag(
	ctx: Context,
	ref: string | undefined,
	flagName: string,
	parentRef?: string,
) {
	if (ref === undefined || ref === '') {
		throw usageError(`--${flagName} is required`)
	}
	const collections = await ctx.client.query(api.collections.list, {})
	const collection = resolveCollection(
		collections,
		ref,
		parentRef,
		'--parent',
	)
	const byId = indexCollections(collections)
	return { collection, path: collectionPath(collection._id, byId) }
}

async function resolveOptionalSection(
	ctx: Context,
	collectionId: Id<'collections'>,
	ref: string | undefined,
): Promise<Id<'sections'> | undefined> {
	if (ref === undefined) return undefined
	const sections = await ctx.client.query(api.sections.listByCollection, {
		collectionId,
	})
	return resolveSection(sections, ref)._id
}

function toggleCommand(
	name: 'flag' | 'retire',
	summary: string,
	field: 'flaggedAt' | 'retiredAt',
) {
	return {
		name,
		summary,
		usage: 'add|remove <id...>',
		run: async (
			ctx: Context,
			{ positionals }: { positionals: Array<string> },
		) => {
			const [action, ...rest] = positionals
			if (action !== 'add' && action !== 'remove') {
				throw usageError(`First argument must be "add" or "remove"`)
			}
			const cardIds = requireIds(rest, 'card') as Array<Id<'cards'>>
			const value = action === 'add' ? ctx.io.now() : null
			await ctx.client.mutation(api.cards.updateMany, {
				cardIds,
				[field]: value,
			})
			ctx.io.stdout(
				renderRows(
					cardIds.map(id => ({ id })),
					['id'],
					ctx.format,
				),
			)
		},
	}
}

export const card: Group = {
	name: 'card',
	summary: 'List, show, create, edit, organize, or delete cards.',
	commands: [
		{
			name: 'list',
			summary: 'List cards in a collection.',
			usage: '--in <collection> [--parent <parent>] [--section <section>] [--flagged] [--retired] [--count]',
			options: {
				in: { type: 'string' },
				parent: { type: 'string' },
				section: { type: 'string' },
				flagged: { type: 'boolean' },
				retired: { type: 'boolean' },
				count: { type: 'boolean' },
			},
			fields: CARD_FIELDS,
			run: async (ctx, { values, positionals }) => {
				if (positionals.length > 0) {
					throw usageError('card list takes no positional arguments')
				}
				const { collection, path } = await resolveCollectionFromFlag(
					ctx,
					values.in as string | undefined,
					'in',
					values.parent as string | undefined,
				)
				const sectionId = await resolveOptionalSection(
					ctx,
					collection._id,
					values.section as string | undefined,
				)
				let cards = await ctx.client.query(api.cards.listByCollection, {
					collectionId: collection._id,
				})
				if (sectionId !== undefined) {
					cards = cards.filter(c => c.sectionId === sectionId)
				}
				if (values.flagged === true) {
					cards = cards.filter(c => c.flaggedAt !== undefined)
				}
				if (values.retired === true) {
					cards = cards.filter(c => c.retiredAt !== undefined)
				}
				if (values.count === true) {
					ctx.io.stdout(renderCount(cards.length, ctx.format))
					return
				}
				ctx.io.stdout(
					renderRows(
						cards.map(c => cardRecord(c, path)),
						ctx.fields,
						ctx.format,
					),
				)
			},
		},
		{
			name: 'show',
			summary: 'Show one card.',
			usage: '<id>',
			fields: CARD_FIELDS,
			run: async (ctx, { positionals }) => {
				const cardId = requireOne(positionals, 'card id') as Id<'cards'>
				const doc = await ctx.client.query(api.cards.get, { cardId })
				const collection = await ctx.client.query(api.collections.get, {
					collectionId: doc.collectionId,
					expandPath: true,
				})
				const ancestors = collection.path
					.map(entry =>
						typeof entry === 'string' ? entry : entry.title,
					)
					.filter(Boolean)
				const path = [...ancestors, collection.title].join(' / ')
				ctx.io.stdout(
					renderRow(cardRecord(doc, path), ctx.fields, ctx.format),
				)
			},
		},
		{
			name: 'create',
			summary: 'Create one card, or many from a JSONL file.',
			usage: `--in <collection> [--section <section>] --prompt <text|-> --answer <text|->
       push card create --in <collection> [--section <section>] --from <cards.jsonl|-> [--dry-run]`,
			options: {
				in: { type: 'string' },
				parent: { type: 'string' },
				section: { type: 'string' },
				prompt: { type: 'string' },
				answer: { type: 'string' },
				from: { type: 'string' },
				'dry-run': { type: 'boolean' },
			},
			run: async (ctx, { values, positionals }) => {
				if (positionals.length > 0) {
					throw usageError(
						'card create takes flags, not positional arguments',
					)
				}
				const from = values.from as string | undefined
				const promptFlag = values.prompt as string | undefined
				const answerFlag = values.answer as string | undefined
				const dryRun = values['dry-run'] === true

				if (from !== undefined) {
					if (promptFlag !== undefined || answerFlag !== undefined) {
						throw usageError(
							'Give --from or --prompt/--answer, not both',
						)
					}
					const { collection } = await resolveCollectionFromFlag(
						ctx,
						values.in as string | undefined,
						'in',
						values.parent as string | undefined,
					)
					const sectionId = await resolveOptionalSection(
						ctx,
						collection._id,
						values.section as string | undefined,
					)
					let raw: string
					if (from === '-') {
						raw = await ctx.io.readStdin()
					} else {
						try {
							raw = await readFile(from, 'utf8')
						} catch (error) {
							throw new CliError(
								'invalid_input',
								`Could not read ${from}: ${error instanceof Error ? error.message : String(error)}`,
							)
						}
					}
					const cards = parseCardsJsonl(raw)
					if (cards.length > MAX_CREATE_MANY) {
						throw new CliError(
							'invalid_input',
							`Too many cards: at most ${MAX_CREATE_MANY} per call (got ${cards.length})`,
						)
					}
					if (dryRun) {
						ctx.io.stdout(
							renderRow(
								{ count: cards.length, valid: true },
								['count', 'valid'],
								ctx.format,
							),
						)
						return
					}
					const ids = await ctx.client.mutation(
						api.cards.createMany,
						{
							collectionId: collection._id,
							...(sectionId !== undefined && { sectionId }),
							cards,
						},
					)
					ctx.io.stdout(
						renderRows(
							ids.map(id => ({ id })),
							['id'],
							ctx.format,
						),
					)
					return
				}

				if (dryRun) {
					throw usageError('--dry-run is only supported with --from')
				}
				if (promptFlag === undefined && answerFlag === undefined) {
					throw usageError(
						'Give --prompt and/or --answer, or --from <cards.jsonl|->',
					)
				}
				const { collection } = await resolveCollectionFromFlag(
					ctx,
					values.in as string | undefined,
					'in',
					values.parent as string | undefined,
				)
				const sectionId = await resolveOptionalSection(
					ctx,
					collection._id,
					values.section as string | undefined,
				)
				const stdinUsed = { value: false }
				const prompt = await readTextValue(
					ctx.io,
					promptFlag,
					stdinUsed,
				)
				const answer = await readTextValue(
					ctx.io,
					answerFlag,
					stdinUsed,
				)
				const id = await ctx.client.mutation(api.cards.create, {
					collectionId: collection._id,
					...(sectionId !== undefined && { sectionId }),
					...(prompt !== undefined && { prompt }),
					...(answer !== undefined && { answer }),
				})
				ctx.io.stdout(renderRow({ id }, ['id'], ctx.format))
			},
		},
		{
			name: 'edit',
			summary: 'Edit a card prompt or answer.',
			usage: '<id> [--prompt <text|->] [--answer <text|->]',
			options: {
				prompt: { type: 'string' },
				answer: { type: 'string' },
			},
			run: async (ctx, { values, positionals }) => {
				const cardId = requireOne(positionals, 'card id') as Id<'cards'>
				const stdinUsed = { value: false }
				const prompt = await readTextValue(
					ctx.io,
					values.prompt as string | undefined,
					stdinUsed,
				)
				const answer = await readTextValue(
					ctx.io,
					values.answer as string | undefined,
					stdinUsed,
				)
				if (prompt === undefined && answer === undefined) {
					throw usageError('Give --prompt and/or --answer')
				}
				await ctx.client.mutation(api.cards.update, {
					cardId,
					...(prompt !== undefined && { prompt }),
					...(answer !== undefined && { answer }),
				})
				ctx.io.stdout(renderRow({ id: cardId }, ['id'], ctx.format))
			},
		},
		toggleCommand('flag', 'Flag or unflag cards.', 'flaggedAt'),
		toggleCommand('retire', 'Retire or unretire cards.', 'retiredAt'),
		{
			name: 'move',
			summary: 'Move cards to another collection.',
			usage: '<id...> --to <collection> [--parent <parent>]',
			options: {
				to: { type: 'string' },
				parent: { type: 'string' },
			},
			run: async (ctx, { values, positionals }) => {
				const cardIds = requireIds(positionals, 'card') as Array<
					Id<'cards'>
				>
				const { collection } = await resolveCollectionFromFlag(
					ctx,
					values.to as string | undefined,
					'to',
					values.parent as string | undefined,
				)
				await ctx.client.mutation(
					api.collectionItems.moveToCollection,
					{
						cardIds,
						sectionIds: [],
						collectionId: collection._id,
					},
				)
				ctx.io.stdout(
					renderRows(
						cardIds.map(id => ({ id })),
						['id'],
						ctx.format,
					),
				)
			},
		},
		{
			name: 'reorder',
			summary: 'Reorder cards within a collection.',
			usage: '<id...> (--section <section> | --unsectioned) (--after <id> | --first)',
			options: {
				section: { type: 'string' },
				unsectioned: { type: 'boolean' },
				...PLACEMENT,
			},
			run: async (ctx, { values, positionals }) => {
				const cardIds = requireIds(positionals, 'card') as Array<
					Id<'cards'>
				>
				const sectionFlag = values.section as string | undefined
				const unsectioned = values.unsectioned === true
				if (
					(sectionFlag === undefined && !unsectioned) ||
					(sectionFlag !== undefined && unsectioned)
				) {
					throw usageError(
						'Give --section <section> or --unsectioned, not both',
					)
				}
				const afterId = parsePlacement(
					values,
					true,
				) as Id<'cards'> | null
				let sectionId: Id<'sections'> | null = null
				if (sectionFlag !== undefined) {
					const firstCard = await ctx.client.query(api.cards.get, {
						cardId: cardIds[0]!,
					})
					const sections = await ctx.client.query(
						api.sections.listByCollection,
						{ collectionId: firstCard.collectionId },
					)
					sectionId = resolveSection(sections, sectionFlag)._id
				}
				await ctx.client.mutation(api.cards.move, {
					cardIds,
					sectionId,
					afterId,
				})
				ctx.io.stdout(
					renderRows(
						cardIds.map(id => ({ id })),
						['id'],
						ctx.format,
					),
				)
			},
		},
		{
			name: 'delete',
			summary: 'Delete cards permanently.',
			usage: `<id...> [--dry-run] [--force]\n\n${DELETE_USAGE}`,
			options: DELETE_OPTIONS,
			run: async (ctx, { values, positionals }) => {
				const uniqueIds = [
					...new Set(requireIds(positionals, 'card')),
				] as Array<Id<'cards'>>
				const docs = await Promise.all(
					uniqueIds.map(cardId =>
						ctx.client.query(api.cards.get, { cardId }),
					),
				)
				const reps = docs.reduce((sum, doc) => sum + doc.repCount, 0)
				if (isDryRun(values)) {
					printPreview(ctx, { cards: docs.length, reps })
					return
				}
				if (reps > 0 && !isForced(values)) throw forceRequired(reps)
				const removed = await ctx.client.mutation(api.cards.remove, {
					cardIds: uniqueIds,
				})
				ctx.io.stdout(
					renderRows(
						removed.map(doc => ({ deleted: doc._id })),
						['deleted'],
						ctx.format,
					),
				)
			},
		},
	],
}
