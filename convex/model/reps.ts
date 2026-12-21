import { ConvexError } from 'convex/values'
import { DateTime } from 'luxon'

import { assertIsoDate } from '../../shared/date'
import { type Doc, type Id } from '../_generated/dataModel'
import { type MutationCtx, type QueryCtx } from '../_generated/server'
import type { Rep, RepCreate, RepCreated, RepPatch } from '../validators/reps'
import * as Cards from './cards'
import { updateCardSrs } from './srs/replay'

/** Project widened storage rows into the target Rep API shape. */
export function toRep(rep: Doc<'reps'>): Rep {
	if (rep.cardId === undefined) {
		throw new Error('Rep is missing card')
	}

	return {
		_id: rep._id,
		_creationTime: rep._creationTime,
		ownerId: rep.ownerId,
		cardId: rep.cardId,
		rating: rep.rating,
		date: rep.date,
		guess: rep.guess ?? '',
		stabilityBefore: rep.stabilityBefore,
		difficultyBefore: rep.difficultyBefore,
		stateBefore: rep.stateBefore,
		stepBefore: rep.stepBefore,
		dueDateBefore: rep.dueDateBefore,
		stabilityAfter: rep.stabilityAfter,
		difficultyAfter: rep.difficultyAfter,
		stateAfter: rep.stateAfter,
		stepAfter: rep.stepAfter,
		dueDateAfter: rep.dueDateAfter,
	}
}

export async function requireUserOwns(
	ctx: QueryCtx,
	userId: string,
	repId: Id<'reps'>,
): Promise<Doc<'reps'>> {
	const rep = await ctx.db.get('reps', repId)

	if (!rep || rep.ownerId !== userId) {
		throw new ConvexError('Rep not found')
	}

	return rep
}

export async function listByCard(
	ctx: QueryCtx,
	userId: string,
	cardId: Id<'cards'>,
): Promise<Array<Rep>> {
	await Cards.requireUserOwns(ctx, userId, cardId)

	const reps = await ctx.db
		.query('reps')
		.withIndex('by_cardId_ownerId', q =>
			q.eq('cardId', cardId).eq('ownerId', userId),
		)
		.order('desc')
		.collect()

	// Newest day first. The sort is stable, so same-day reps keep the
	// index's newest-first creation order.
	return reps.sort((a, b) => b.date.localeCompare(a.date)).map(toRep)
}

export async function get(
	ctx: QueryCtx,
	userId: string,
	repId: Id<'reps'>,
): Promise<Rep> {
	return toRep(await requireUserOwns(ctx, userId, repId))
}

export async function create(
	ctx: MutationCtx,
	userId: string,
	fields: RepCreate,
): Promise<RepCreated> {
	const card = await Cards.requireUserOwns(ctx, userId, fields.cardId)

	// Every rep must identify the calendar day on which it happened. The
	// client supplies that day because the backend does not know the user's
	// timezone. In particular, do not default it to the current UTC date here.
	const { date, rating } = fields
	assertCompletionDateIsValid(date)

	const repCount = await Cards.countReps(ctx, card)
	const repId = await ctx.db.insert('reps', {
		ownerId: userId,
		cardId: fields.cardId,
		rating,
		date,
		guess: fields.guess ?? '',
	})

	await ctx.db.patch('cards', card._id, { repCount: repCount + 1 })
	await updateCardSrs(ctx, card, date)

	// Read back after SRS, which fills in both.
	return {
		rep: await get(ctx, userId, repId),
		card: await Cards.get(ctx, userId, card._id),
	}
}

export async function update(
	ctx: MutationCtx,
	userId: string,
	repId: Id<'reps'>,
	patch: RepPatch,
): Promise<void> {
	const rep = await requireUserOwns(ctx, userId, repId)
	if (rep.cardId === undefined) {
		throw new Error('Rep is missing card')
	}
	const card = await Cards.requireUserOwns(ctx, userId, rep.cardId)

	const { rating, date } = patch
	if (rating === undefined && date === undefined) {
		// Patch now and early return to avoid SRS stuff.
		await ctx.db.patch('reps', repId, patch)
		return
	}

	if (date !== undefined) assertCompletionDateIsValid(date)

	await ctx.db.patch('reps', repId, patch)

	// Replay from the earliest day this edit touches: the old day, since the
	// rep may have moved later, or the new day, if it moved earlier.
	const replayFrom = date !== undefined && date < rep.date ? date : rep.date
	await updateCardSrs(ctx, card, replayFrom)
}

export async function remove(
	ctx: MutationCtx,
	userId: string,
	repId: Id<'reps'>,
): Promise<Rep> {
	const rep = await requireUserOwns(ctx, userId, repId)
	const card =
		rep.cardId === undefined ? null : await ctx.db.get('cards', rep.cardId)
	const repCount = card ? await Cards.countReps(ctx, card) : 0
	await ctx.db.delete('reps', repId)

	if (card?.ownerId === userId) {
		await ctx.db.patch('cards', card._id, { repCount: repCount - 1 })
		await updateCardSrs(ctx, card, rep.date)
	}

	return toRep(rep)
}

function assertCompletionDateIsValid(date: string): void {
	assertIsoDate(date)
	// A user's local calendar can be one day ahead of UTC. Accepting tomorrow
	// in UTC lets those clients submit their real local completion day while
	// still rejecting dates that cannot be "today" in any timezone.
	const latestCompletionDate = DateTime.utc().plus({ days: 1 }).toISODate()
	if (latestCompletionDate === null || date > latestCompletionDate) {
		throw new ConvexError("Can't have a completed rep in the future")
	}
}
