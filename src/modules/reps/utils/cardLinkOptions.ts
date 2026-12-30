import type { Doc } from '@convex/_generated/dataModel'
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
