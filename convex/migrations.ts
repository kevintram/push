import { v } from 'convex/values'

import { internal } from './_generated/api'
import { internalMutation } from './_generated/server'
import * as Cards from './model/cards'
import * as Sections from './model/sections'
import { updateCardSrs } from './model/srs/replay'

/**
 * Replays every card's full rep history under the current scheduler
 * parameters, rewriting each rep's derived SRS fields and the card's due
 * date. Run on the dev deployment after changing `REQUEST_RETENTION`:
 *
 *   npx convex run migrations:replayAllCardSrs
 *
 * Each page logs its cursor; pass it back to resume a run that stopped.
 */
export const replayAllCardSrs = internalMutation({
	args: {
		cursor: v.optional(v.string()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const page = await ctx.db
			.query('cards')
			.paginate({ cursor: args.cursor ?? null, numItems: 10 })

		for (const card of page.page) {
			try {
				// The empty string sorts before every isoDate, so this replays
				// the whole history from an empty card.
				await updateCardSrs(ctx, card, '')
			} catch (error) {
				// Replay throws before writing, so a bad card is left as it was.
				console.error(
					`replayAllCardSrs skipped card ${card._id}`,
					error,
				)
			}
		}

		console.log(`replayAllCardSrs next cursor: ${page.continueCursor}`)
		if (!page.isDone) {
			await ctx.scheduler.runAfter(
				0,
				internal.migrations.replayAllCardSrs,
				{ cursor: page.continueCursor },
			)
		}
	},
})

/**
 * Ranks every section and card created before ordering existed, keeping each
 * list's order, a page of collections per transaction. Run once per
 * deployment, then `rank` can become required:
 *
 *   npx convex run migrations:backfillRanks
 *   npx convex run --prod migrations:backfillRanks
 */
export const backfillRanks = internalMutation({
	args: {
		cursor: v.optional(v.string()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const page = await ctx.db
			.query('collections')
			.paginate({ cursor: args.cursor ?? null, numItems: 50 })

		for (const collection of page.page) {
			await Sections.backfillForCollection(ctx, collection._id)
			await Cards.backfillForCollection(ctx, collection._id)
		}

		if (!page.isDone) {
			await ctx.scheduler.runAfter(0, internal.migrations.backfillRanks, {
				cursor: page.continueCursor,
			})
		}
	},
})

/**
 * Copies `notes` into `guess` on every rep that has no guess yet. Safe to
 * re-run: a rep that already has a guess is left alone. Run it once this
 * deploys, and again once clients write `guess`, to catch reps created in
 * between:
 *
 *   npx convex run migrations:backfillRepGuesses
 *   npx convex run --prod migrations:backfillRepGuesses
 */
export const backfillRepGuesses = internalMutation({
	args: {
		cursor: v.optional(v.string()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const page = await ctx.db
			.query('reps')
			.paginate({ cursor: args.cursor ?? null, numItems: 100 })

		for (const rep of page.page) {
			if (rep.guess === undefined) {
				await ctx.db.patch('reps', rep._id, {
					guess: rep.notes ?? '',
				})
			}
		}

		if (!page.isDone) {
			await ctx.scheduler.runAfter(
				0,
				internal.migrations.backfillRepGuesses,
				{ cursor: page.continueCursor },
			)
			return
		}
		console.log('backfillRepGuesses done')
	},
})

/**
 * Removes `description` and `notes` from every rep, so the schema can drop
 * them. There is no way back, so export a backup first:
 *
 *   npx convex run migrations:clearRepDescriptionsAndNotes
 *   npx convex run --prod migrations:clearRepDescriptionsAndNotes
 *
 * A rep without a guess is left alone, since its notes were never copied. If
 * the log counts any, run `backfillRepGuesses` and then this again.
 */
export const clearRepDescriptionsAndNotes = internalMutation({
	args: {
		cursor: v.optional(v.string()),
		skipped: v.optional(v.number()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const page = await ctx.db
			.query('reps')
			.paginate({ cursor: args.cursor ?? null, numItems: 100 })

		let skipped = args.skipped ?? 0
		for (const rep of page.page) {
			if (rep.guess === undefined) skipped++
			else if (rep.description !== undefined || rep.notes !== undefined) {
				await ctx.db.patch('reps', rep._id, {
					description: undefined,
					notes: undefined,
				})
			}
		}

		if (!page.isDone) {
			await ctx.scheduler.runAfter(
				0,
				internal.migrations.clearRepDescriptionsAndNotes,
				{ cursor: page.continueCursor, skipped },
			)
			return
		}
		console.log(
			`clearRepDescriptionsAndNotes done, skipped ${skipped} without a guess`,
		)
	},
})
