import { type Infer, v } from 'convex/values'

import { cardRead, learningState } from './cards'
import { rating } from './repRatings'

export { rating }

export const repBase = v.object({
	ownerId: v.string(),
	cardId: v.id('cards'),
	// Every rep is a completed recall: how it went, and the client's local
	// calendar day it happened on.
	rating,
	date: v.string(), // YYYY-MM-DD
	// What the user guessed before rating. Optional until every deployment has
	// run `migrations.backfillRepGuesses`; reads default it to empty.
	guess: v.optional(v.string()),
	// Replaced by `guess`. Nothing reads or writes them, but stored reps still
	// have them.
	description: v.optional(v.string()),
	notes: v.optional(v.string()),
	stabilityBefore: v.optional(v.number()),
	difficultyBefore: v.optional(v.number()),
	stateBefore: v.optional(learningState),
	stepBefore: v.optional(v.number()),
	dueDateBefore: v.optional(v.string()),
	stabilityAfter: v.optional(v.number()),
	difficultyAfter: v.optional(v.number()),
	stateAfter: v.optional(learningState),
	stepAfter: v.optional(v.number()),
	dueDateAfter: v.optional(v.string()),
})

export const repRead = repBase.omit('description', 'notes').extend({
	guess: v.string(),
	_id: v.id('reps'),
	_creationTime: v.number(),
})

// The guess starts empty when omitted. `ownerId` comes from the caller's
// identity and the SRS snapshots from replay.
export const repCreate = repBase.pick('cardId', 'rating', 'date', 'guess')

// A rep can be re-rated or re-dated but never reopened, so no field is
// clearable and every field is optional.
export const repPatch = repBase.pick('rating', 'date', 'guess').partial()

// A new rep and its card, both as they stand once SRS has run.
export const repCreated = v.object({
	rep: repRead,
	card: cardRead,
})

export type Rep = Infer<typeof repRead>
export type RepCreate = Infer<typeof repCreate>
export type RepCreated = Infer<typeof repCreated>
export type RepPatch = Infer<typeof repPatch>
