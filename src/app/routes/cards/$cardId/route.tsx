import type { Id } from '@convex/_generated/dataModel'
import { createFileRoute, redirect } from '@tanstack/react-router'

import { LoadingIndicator } from '~/components/LoadingIndicator'
import { cardQueries } from '~/modules/reps/api/cardQueries'

// Cards had pages here, at this address and the ones under it. Links to them
// lead to the card in its collection.
export const Route = createFileRoute('/cards/$cardId')({
	// The path segment is only ever a card document id, so brand it once
	// here instead of casting at every consumer.
	params: {
		parse: (params: { cardId: string }) => ({
			cardId: params.cardId as Id<'cards'>,
		}),
		stringify: (params: { cardId: Id<'cards'> }) => ({
			cardId: params.cardId,
		}),
	},
	loader: async ({ context: { auth, queryClient }, params: { cardId } }) => {
		if (!auth.isAuthenticated) return

		const { collectionId } = await queryClient.ensureQueryData(
			cardQueries.detail(cardId),
		)
		throw redirect({
			to: '/collection/$collectionId',
			params: { collectionId },
			search: { card: cardId },
			// Back skips the old address, which would only lead here again.
			replace: true,
		})
	},
	// Shows while the card loads, once signing in has reloaded the route.
	component: LoadingIndicator,
})
