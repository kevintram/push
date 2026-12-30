import type { Doc } from '@convex/_generated/dataModel'
import type { ParsedLocation } from '@tanstack/react-router'
import { DateTime } from 'luxon'

declare module '@tanstack/react-router' {
	interface HistoryState {
		followedAt?: number
	}
}

/** Link props that open a card in its collection. */
export function cardLinkOptions({
	_id,
	collectionId,
}: Pick<Doc<'cards'>, '_id' | 'collectionId'>) {
	return {
		to: '/collection/$collectionId',
		params: { collectionId },
		search: { card: _id },
		// Makes each click a new visit, so following a link to the page that is
		// already open goes back to the card.
		state: () => ({ followedAt: DateTime.now().toMillis() }),
	} as const
}

/**
 * Whether an address was made by `cardLinkOptions`: a collection, and the card
 * to go to in it.
 */
export function isCardLink({
	pathname,
	search,
}: Pick<ParsedLocation, 'pathname' | 'search'>) {
	return pathname.startsWith('/collection/') && 'card' in search
}
