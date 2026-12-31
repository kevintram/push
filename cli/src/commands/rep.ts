import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { assertIsoDate } from '../../../shared/date'
import { usageError } from '../output/errors'
import { renderRow, renderRows } from '../output/render'
import { REP_FIELDS, repRecord } from '../service/records'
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

const RATINGS = ['miss', 'hard', 'good', 'easy'] as const
type Rating = (typeof RATINGS)[number]

function parseRating(value: unknown, required: boolean): Rating | undefined {
	if (value === undefined) {
		if (required) {
			throw usageError(`--rating is required (${RATINGS.join('|')})`)
		}
		return undefined
	}
	if (
		typeof value === 'string' &&
		(RATINGS as ReadonlyArray<string>).includes(value)
	) {
		return value as Rating
	}
	throw usageError(
		`Unknown rating "${String(value)}". Ratings: ${RATINGS.join(', ')}`,
	)
}

function parseDateFlag(value: unknown): string | undefined {
	if (value === undefined) return undefined
	const date = String(value)
	try {
		assertIsoDate(date)
	} catch {
		throw usageError(`--date is not a YYYY-MM-DD date: ${date}`)
	}
	return date
}

export const rep: Group = {
	name: 'rep',
	summary: 'List, record, edit, or delete reps.',
	commands: [
		{
			name: 'list',
			summary: 'List reps for a card.',
			usage: '<card-id>',
			fields: REP_FIELDS,
			run: async (ctx, { positionals }) => {
				const cardId = requireOne(positionals, 'card id') as Id<'cards'>
				const reps = await ctx.client.query(api.reps.listByCard, {
					cardId,
				})
				ctx.io.stdout(
					renderRows(reps.map(repRecord), ctx.fields, ctx.format),
				)
			},
		},
		{
			name: 'show',
			summary: 'Show one rep.',
			usage: '<id>',
			fields: REP_FIELDS,
			run: async (ctx, { positionals }) => {
				const repId = requireOne(positionals, 'rep id') as Id<'reps'>
				const doc = await ctx.client.query(api.reps.get, { repId })
				ctx.io.stdout(renderRow(repRecord(doc), ctx.fields, ctx.format))
			},
		},
		{
			name: 'create',
			summary: 'Record a completed rep and reschedule the card.',
			usage: '<card-id> --rating miss|hard|good|easy [--date YYYY-MM-DD] [--guess <text|->]',
			options: {
				rating: { type: 'string' },
				date: { type: 'string' },
				guess: { type: 'string' },
			},
			fields: REP_FIELDS,
			run: async (ctx, { values, positionals }) => {
				const cardId = requireOne(positionals, 'card id') as Id<'cards'>
				const rating = parseRating(values.rating, true)!
				const date = parseDateFlag(values.date) ?? ctx.today
				const stdinUsed = { value: false }
				const guess = await readTextValue(
					ctx.io,
					values.guess as string | undefined,
					stdinUsed,
				)
				const result = await ctx.client.mutation(api.reps.create, {
					cardId,
					rating,
					date,
					...(guess !== undefined && { guess }),
				})
				ctx.io.stdout(
					renderRow(repRecord(result.rep), ctx.fields, ctx.format),
				)
			},
		},
		{
			name: 'edit',
			summary: 'Edit a rep and reschedule the card.',
			usage: '<id> [--rating miss|hard|good|easy] [--date YYYY-MM-DD] [--guess <text|->]',
			options: {
				rating: { type: 'string' },
				date: { type: 'string' },
				guess: { type: 'string' },
			},
			run: async (ctx, { values, positionals }) => {
				const repId = requireOne(positionals, 'rep id') as Id<'reps'>
				const rating = parseRating(values.rating, false)
				const date = parseDateFlag(values.date)
				const stdinUsed = { value: false }
				const guess = await readTextValue(
					ctx.io,
					values.guess as string | undefined,
					stdinUsed,
				)
				if (
					rating === undefined &&
					date === undefined &&
					guess === undefined
				) {
					throw usageError(
						'Give at least one of --rating, --date, or --guess',
					)
				}
				await ctx.client.mutation(api.reps.update, {
					repId,
					...(rating !== undefined && { rating }),
					...(date !== undefined && { date }),
					...(guess !== undefined && { guess }),
				})
				ctx.io.stdout(renderRow({ id: repId }, ['id'], ctx.format))
			},
		},
		{
			name: 'delete',
			summary: 'Delete a rep and reschedule the card.',
			usage: `<id> [--dry-run] [--force]\n\n${DELETE_USAGE}`,
			options: DELETE_OPTIONS,
			run: async (ctx, { values, positionals }) => {
				const repId = requireOne(positionals, 'rep id') as Id<'reps'>
				// Verify the rep exists before previewing or checking --force.
				await ctx.client.query(api.reps.get, { repId })
				if (isDryRun(values)) {
					printPreview(ctx, { reps: 1 })
					return
				}
				if (!isForced(values)) throw forceRequired(1)
				await ctx.client.mutation(api.reps.remove, { repId })
				ctx.io.stdout(
					renderRow({ deleted: repId }, ['deleted'], ctx.format),
				)
			},
		},
	],
}
