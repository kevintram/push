import type { Card } from '@convex/validators/cards'
import type { Rep } from '@convex/validators/reps'

import type { DateString } from '~/types/date'

export type { Card, Rep }

/** Client-derived scheduling metadata displayed alongside a card. */
export type CardSrsState = {
	stability: number | null
	lastRepAt: DateString | null
	lastRating: Rating | null
	nextDueAt: DateString | null
	/** Recall probability today, between zero and one. */
	retrievability: number | null
}

export type Rating = NonNullable<Rep['rating']>
