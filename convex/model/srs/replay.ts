// Completed reps are the source of truth for SRS state. Everything else in
// this file is derived from that history and can be rebuilt by replaying it.
// A rep counts as completed exactly when it has a rating; its `date` is then
// the day it happened.
//
// Rep dates are calendar dates, not timestamps. We represent them as UTC
// midnight while inside ts-fsrs so a replay never depends on the local timezone
// or wall clock of the machine running it.
import { DateTime } from 'luxon'
import * as fsrs from 'ts-fsrs'

import { assertIsoDate } from '../../../shared/date'
import type { Doc } from '../../_generated/dataModel'
import type { MutationCtx } from '../../_generated/server'
import { assertNonNull } from '../../utils/assertNonNull'
import type { Card } from '../../validators/cards'
import type { Rep } from '../../validators/reps'

export type CardSrsState = Pick<
	Card,
	'stability' | 'difficulty' | 'state' | 'step'
> & { dueDate: string; lastRepDate: string | undefined }

export type RepSrsPatch = Pick<
	Rep,
	'stabilityBefore' | 'difficultyBefore' | 'stepBefore' | 'stepAfter'
> &
	Required<
		Pick<
			Rep,
			| 'stateBefore'
			| 'dueDateBefore'
			| 'stabilityAfter'
			| 'difficultyAfter'
			| 'stateAfter'
			| 'dueDateAfter'
		>
	>

export interface ReplayResult {
	repPatches: Array<{ rep: Rep; patch: RepSrsPatch }>
	cardState: CardSrsState
}

const REQUEST_RETENTION = 0.9
const fsrsScheduler = fsrs.fsrs({
	request_retention: REQUEST_RETENTION,
	// The app stores completion and due dates as calendar dates, without an
	// intraday time. Skip learning and relearning steps measured in minutes so
	// every rating produces a representable due date.
	learning_steps: [],
	relearning_steps: [],
})

function toReplayRep(rep: Doc<'reps'>): Rep {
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
		description: rep.description,
		notes: rep.notes,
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

/**
 * Recompute and persist a card's SRS state from the first affected day.
 *
 * Callers must verify ownership before entering this helper. All reads and
 * writes stay in the caller's mutation so a rep edit and its derived state
 * commit atomically.
 */
export async function updateCardSrs(
	ctx: MutationCtx,
	card: Pick<Card, '_id'>,
	startingFrom: string, // an isoDate
): Promise<void> {
	// Only the suffix at or after the changed date needs to be replayed. The
	// latest completed rep before it is enough to reconstruct the starting
	// scheduler state.
	const reps = (
		await ctx.db
			.query('reps')
			.withIndex('by_cardId_date', query =>
				query.eq('cardId', card._id).gte('date', startingFrom),
			)
			.order('asc')
			.collect()
	).map(toReplayRep)

	const previousRow = await ctx.db
		.query('reps')
		.withIndex('by_cardId_date', query =>
			query.eq('cardId', card._id).lt('date', startingFrom),
		)
		.order('desc')
		.first()
	const previousRep =
		previousRow === null ? undefined : toReplayRep(previousRow)

	const { repPatches, cardState } = replay({ previousRep, reps })
	const lastCompletedRep = reps.at(-1) ?? previousRep

	for (const { rep, patch } of repPatches) {
		await ctx.db.patch('reps', rep._id, patch)
	}

	await ctx.db.patch('cards', card._id, {
		stability: cardState.stability,
		difficulty: cardState.difficulty,
		state: cardState.state,
		step: cardState.step,
		// An empty replay uses an epoch-backed ts-fsrs card internally. It is not
		// a real schedule, so clearing the final completed rep must clear dueDate.
		dueDate:
			cardState.lastRepDate === undefined ? undefined : cardState.dueDate,
		lastReview: undefined,
		lastRep:
			lastCompletedRep === undefined
				? undefined
				: {
						id: lastCompletedRep._id,
						date: lastCompletedRep.date,
						rating: lastCompletedRep.rating,
					},
	})
}

/**
 * Replay the part of a card's history affected by a rep change.
 *
 * This function is deliberately independent of Convex. Keeping the scheduling
 * loop pure makes historical edits deterministic and gives callers the exact
 * database patches to persist in their own transaction.
 */
export function replay({
	previousRep,
	reps,
}: {
	previousRep?: Rep
	reps: ReadonlyArray<Rep>
}): ReplayResult {
	const repPatches: ReplayResult['repPatches'] = []
	const firstRepToReplay = reps[0]
	// A partially populated seed is not safe to resume from, so fall back to a
	// full replay.
	let card =
		previousRep?.stabilityAfter === undefined
			? {
					...fsrs.createEmptyCard(
						firstRepToReplay
							? isoToJsDate(firstRepToReplay.date)
							: DateTime.fromMillis(0, {
									zone: 'utc',
								}).toJSDate(),
					),
					// Skip New so the first completed rep enters the learning
					// schedule instead of immediately repeating the card.
					state: fsrs.State.Learning,
				}
			: cardSrsStateToFsrsCard({
					stability: assertNonNull(
						previousRep.stabilityAfter,
						'Rep is missing stabilityAfter',
					),
					difficulty: assertNonNull(
						previousRep.difficultyAfter,
						'Rep is missing difficultyAfter',
					),
					state: previousRep.stateAfter ?? 'LEARNING',
					step: previousRep.stepAfter,
					dueDate: assertNonNull(
						previousRep.dueDateAfter,
						'Rep is missing dueDateAfter',
					),
					lastRepDate: previousRep.date,
				})

	for (const rep of reps) {
		const { date, rating } = rep
		const beforeState = fsrsCardToCardSrsState(card)
		const { card: nextCard } = fsrsScheduler.next(
			card,
			isoToJsDate(date),
			repRatingToFsrsGrade(rating),
		)
		const afterState = fsrsCardToCardSrsState(nextCard)

		repPatches.push({
			rep,
			patch: {
				stabilityBefore: beforeState.stability,
				difficultyBefore: beforeState.difficulty,
				stateBefore: beforeState.state,
				stepBefore: beforeState.step,
				dueDateBefore: beforeState.dueDate,
				stabilityAfter: assertNonNull(
					afterState.stability,
					'SRS state is missing stability',
				),
				difficultyAfter: assertNonNull(
					afterState.difficulty,
					'SRS state is missing difficulty',
				),
				stateAfter: afterState.state,
				stepAfter: afterState.step,
				dueDateAfter: afterState.dueDate,
			},
		})
		card = nextCard
	}

	return { repPatches, cardState: fsrsCardToCardSrsState(card) }
}

// TODO(4): Consider extracting these ts-fsrs boundary conversions into a
// dedicated adapter module.
/** Reconstruct a ts-fsrs card from the application's normalized SRS state. */
export function cardSrsStateToFsrsCard(srsState: CardSrsState): fsrs.Card {
	const lastRepDate = assertNonNull(
		srsState.lastRepDate,
		'SRS state is missing lastRepDate',
	)
	const stability = assertNonNull(
		srsState.stability,
		'SRS state is missing stability',
	)
	const difficulty = assertNonNull(
		srsState.difficulty,
		'SRS state is missing difficulty',
	)

	const state = cardStateToFsrsState(srsState.state)
	const jsRepDate = isoToJsDate(lastRepDate)

	return {
		...fsrs.createEmptyCard(jsRepDate),
		due: isoToJsDate(srsState.dueDate),
		stability,
		difficulty,
		state,
		learning_steps: state === fsrs.State.Review ? 0 : (srsState.step ?? 0),
		last_review: jsRepDate,
	}
}

export function cardStateToFsrsState(state: Card['state']): fsrs.State {
	switch (state) {
		case 'LEARNING':
			return fsrs.State.Learning
		case 'REVIEW':
			return fsrs.State.Review
		case 'RELEARNING':
			return fsrs.State.Relearning
	}
}

export function repRatingToFsrsGrade(
	rating: NonNullable<Rep['rating']>,
): fsrs.Grade {
	switch (rating) {
		case 'miss':
			return fsrs.Rating.Again
		case 'hard':
			return fsrs.Rating.Hard
		case 'good':
			return fsrs.Rating.Good
		case 'easy':
			return fsrs.Rating.Easy
	}
}

function fsrsCardToCardSrsState(card: fsrs.Card): CardSrsState {
	const hasBeenReviewed = card.last_review !== undefined

	return {
		stability: hasBeenReviewed ? card.stability : undefined,
		difficulty: hasBeenReviewed ? card.difficulty : undefined,
		state: fsrsStateToCardState(card.state),
		step:
			card.state === fsrs.State.Review ? undefined : card.learning_steps,
		dueDate: jsDateToIso(card.due),
		lastRepDate:
			card.last_review === undefined
				? undefined
				: jsDateToIso(card.last_review),
	}
}

export function fsrsStateToCardState(state: fsrs.State): Card['state'] {
	switch (state) {
		case fsrs.State.Learning:
			return 'LEARNING'
		case fsrs.State.Review:
			return 'REVIEW'
		case fsrs.State.Relearning:
			return 'RELEARNING'
		case fsrs.State.New:
			throw new Error('A new scheduler state cannot be persisted')
	}
}

export function isoToJsDate(value: string): Date {
	assertIsoDate(value)
	return DateTime.fromISO(value, { zone: 'utc' }).toJSDate()
}

export function jsDateToIso(value: Date): string {
	const date = DateTime.fromJSDate(value, { zone: 'utc' }).toISODate()
	if (date === null) throw new Error('Invalid native date')
	return date
}
