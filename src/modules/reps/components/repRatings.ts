import { Check, CheckCheck, Circle, Construction, X } from 'lucide-react'

import { appHotkeys } from '~/modules/shortcuts/appHotkeys'

import type { Rating } from '../types/rep.types'

/** Each rating, in order, with the key that picks it. */
export const ratings = {
	miss: { label: 'Miss', Icon: X, hotkey: appHotkeys.rateMiss },
	hard: { label: 'Hard', Icon: Construction, hotkey: appHotkeys.rateHard },
	good: { label: 'Good', Icon: Check, hotkey: appHotkeys.rateGood },
	easy: { label: 'Easy', Icon: CheckCheck, hotkey: appHotkeys.rateEasy },
} as const

/** What a rating control shows before a new rep has been rated. */
export const unrated = { label: 'Rate', Icon: Circle } as const

/** Every choice a rating control offers, in order. */
export const ratingChoices = Object.entries(ratings).map(([value, rating]) => ({
	value: value as Rating,
	...rating,
}))

export function getRating(value: Rating | undefined) {
	return value === undefined ? null : ratings[value]
}
