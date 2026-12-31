import { api } from '../../../convex/_generated/api'
import type { Card } from '../../../convex/validators/cards'
import { usageError } from '../output/errors'
import { renderRows, type Row } from '../output/render'
import {
	CARD_FIELDS,
	cardRecord,
	cardSearchRecord,
	collectionSearchRecord,
	SEARCH_FIELDS,
} from '../service/records'
import { collectionPath, indexCollections } from '../service/resolver'
import type { Command, Context } from './command'
import { LIMIT, parseLimit, requireOne, take } from './options'

async function renderCardsWithPaths(
	ctx: Context,
	cards: Array<Card>,
	limit: number | undefined,
): Promise<void> {
	const selected = take(cards, limit)
	const collections =
		selected.length > 0
			? await ctx.client.query(api.collections.list, {})
			: []
	const byId = indexCollections(collections)
	const rows = selected.map(card =>
		cardRecord(card, collectionPath(card.collectionId, byId)),
	)
	ctx.io.stdout(renderRows(rows, ctx.fields, ctx.format))
}

function queueCommand(
	name: string,
	summary: string,
	fetch: (ctx: Context) => Promise<Array<Card>>,
): Command {
	return {
		name,
		summary,
		usage: '[-n N]',
		options: LIMIT,
		fields: CARD_FIELDS,
		run: async (ctx, { values, positionals }) => {
			if (positionals.length > 0) {
				throw usageError(`${name} takes no positional arguments`)
			}
			const limit = parseLimit(values.limit)
			const cards = await fetch(ctx)
			await renderCardsWithPaths(ctx, cards, limit)
		},
	}
}

export const dueView = queueCommand('due', 'List cards due today.', ctx =>
	ctx.client.query(api.due.list, { dueDate: ctx.today }),
)

export const lateView = queueCommand(
	'late',
	'List overdue cards (due before today).',
	ctx => ctx.client.query(api.due.list, { dueDate: { to: ctx.today } }),
)

export const newView = queueCommand(
	'new',
	'List new cards (no due date yet).',
	ctx => ctx.client.query(api.due.list, { dueDate: null }),
)

export const flaggedView = queueCommand('flagged', 'List flagged cards.', ctx =>
	ctx.client.query(api.cards.listFlagged, {}),
)

export const searchView: Command = {
	name: 'search',
	summary: 'Search collections and cards.',
	usage: '<query> [--type collection|card] [-n N]',
	options: {
		...LIMIT,
		type: { type: 'string' },
	},
	fields: SEARCH_FIELDS,
	run: async (ctx, { values, positionals }) => {
		const query = requireOne(positionals, 'search query')
		const type = values.type as string | undefined
		if (type !== undefined && type !== 'collection' && type !== 'card') {
			throw usageError('--type must be "collection" or "card"')
		}
		const limit = parseLimit(values.limit)
		const rows: Array<Row> = []
		if (type === undefined || type === 'collection') {
			const collections = await ctx.client.query(api.collections.search, {
				query,
			})
			rows.push(...collections.map(collectionSearchRecord))
		}
		if (type === undefined || type === 'card') {
			const cards = await ctx.client.query(api.cards.search, { query })
			rows.push(...cards.map(cardSearchRecord))
		}
		ctx.io.stdout(renderRows(take(rows, limit), ctx.fields, ctx.format))
	},
}
