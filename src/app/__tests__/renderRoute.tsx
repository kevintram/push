import type { Doc, Id } from '@convex/_generated/dataModel'
import type { Card } from '@convex/validators/cards'
import { QueryClientProvider } from '@tanstack/react-query'
import {
	createMemoryHistory,
	createRouter,
	RouterProvider,
} from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { ConvexProvider } from 'convex/react'

import { routeTree } from '~/app/routeTree.gen'
import { collectionQueries } from '~/modules/collections/api/collectionQueries'
import { sectionQueries } from '~/modules/collections/api/sectionQueries'
import { cardQueries } from '~/modules/reps/api/cardQueries'
import { dueQueries } from '~/modules/reps/api/dueQueries'
import { repQueries } from '~/modules/reps/api/repQueries'
import type { Rep } from '~/modules/reps/types/rep.types'
import { isCardLink } from '~/modules/reps/utils/cardLinkOptions'
import { createTestConvexClient } from '~/testing/createTestConvexClient'
import { createTestQueryClient } from '~/testing/createTestQueryClient'
import { todayIso } from '~/utils/date'

/*
 * Renders the app at a route over seeded query caches. Test files that use it
 * mock `@clerk/react` and `convex/react` so the auth gate renders signed in.
 */

export const collectionId = 'collection-1' as Id<'collections'>
export const cardId = 'card-1' as Id<'cards'>

export const collection: Doc<'collections'> = {
	_id: collectionId,
	_creationTime: 0,
	title: 'Learning TypeScript',
	description: '',
	ownerId: 'user-1',
	path: [],
	searchText: 'Learning TypeScript',
}

export const card: Card = {
	_id: cardId,
	_creationTime: 0,
	collectionId,
	ownerId: 'user-1',
	prompt: 'What problem do generics solve?',
	answer: 'They preserve type safety across reusable code.',
	state: 'LEARNING',
	lastRep: undefined,
	repCount: 0,
	searchText:
		'What problem do generics solve?\nThey preserve type safety across reusable code.',
}

export const review: Rep = {
	_id: 'review-1' as Id<'reps'>,
	_creationTime: 0,
	cardId,
	ownerId: 'user-1',
	rating: 'good',
	guess: 'Correctly described generics.',
	date: '2026-07-28',
}

export function renderRoute(
	path: string,
	{
		ancestors = [],
		isAuthenticated = true,
		dueCards = [],
		lateCards = [],
		flaggedCards = [],
		missingCard = false,
		missingCollection = false,
		newCards = [],
		collections = [],
		collectionCards = [],
		sections = [],
	}: {
		ancestors?: Array<Doc<'collections'>>
		isAuthenticated?: boolean
		dueCards?: Array<Card>
		lateCards?: Array<Card>
		flaggedCards?: Array<Card>
		missingCard?: boolean
		missingCollection?: boolean
		newCards?: Array<Card>
		collections?: Array<Doc<'collections'>>
		collectionCards?: Array<Card>
		sections?: Array<Doc<'sections'>>
	} = {},
) {
	const queryClient = createTestQueryClient()
	const today = todayIso()
	if (missingCard || missingCollection) {
		queryClient.setDefaultOptions({
			queries: {
				queryFn: () => {
					throw new Error(
						missingCollection
							? 'Collection not found'
							: 'Card not found',
					)
				},
				retry: false,
				staleTime: Infinity,
			},
		})
	}
	// Breadcrumbs read `detailWithPath()`, while the sidebar and move dialog
	// read `list()`, so the `ancestors` fixture has to seed both. Deduped by id
	// so a collection passed in both `collections` and `ancestors` cannot appear twice,
	// and the detail seeds are resolved from the same map `list()` holds so the
	// caches can never disagree about the current collection.
	const collectionsById = new Map(
		[...collections, ...ancestors].map(entry => [entry._id, entry]),
	)
	const currentCollection = {
		...(collectionsById.get(collectionId) ?? collection),
		path: ancestors.map(({ _id }) => _id),
	}
	collectionsById.set(collectionId, currentCollection)
	queryClient.setQueryData(collectionQueries.list().queryKey, [
		...collectionsById.values(),
	])
	queryClient.setQueryData(
		collectionQueries.children(collectionId).queryKey,
		[...collectionsById.values()].filter(
			entry => entry.parentId === collectionId,
		),
	)
	queryClient.setQueryData(dueQueries.listDue(today).queryKey, dueCards)
	queryClient.setQueryData(dueQueries.listLate(today).queryKey, lateCards)
	queryClient.setQueryData(dueQueries.listNew().queryKey, newCards)
	queryClient.setQueryData(cardQueries.listFlagged().queryKey, flaggedCards)
	// Every reader of `detail` expands, and `expandPath` keys its own cache
	// entry, so only the expanded shape is seeded. Its ancestors resolve
	// through the same map, so a collection overridden via `collections` is the one the
	// trail renders.
	if (!missingCollection) {
		queryClient.setQueryData(
			collectionQueries.detail(collectionId, { expandPath: true })
				.queryKey,
			{
				...currentCollection,
				path: currentCollection.path.map(ancestorId =>
					collectionsById.get(ancestorId),
				),
			},
		)
	}
	queryClient.setQueryData(
		cardQueries.listByCollection(collectionId).queryKey,
		collectionCards,
	)
	queryClient.setQueryData(
		sectionQueries.listByCollection(collectionId).queryKey,
		sections,
	)
	// The review queue fetches each card it lands on by id.
	for (const card of newCards) {
		queryClient.setQueryData(cardQueries.detail(card._id).queryKey, card)
		queryClient.setQueryData(repQueries.listByCard(card._id).queryKey, [])
	}
	for (const card of flaggedCards) {
		queryClient.setQueryData(cardQueries.detail(card._id).queryKey, card)
		queryClient.setQueryData(repQueries.listByCard(card._id).queryKey, [])
	}
	if (!missingCard) {
		queryClient.setQueryData(cardQueries.detail(cardId).queryKey, card)
	}
	queryClient.setQueryData(repQueries.listByCard(cardId).queryKey, [review])
	const convexClient = createTestConvexClient()

	const router = createRouter({
		scrollRestoration: ({ location }) => !isCardLink(location),
		routeTree,
		context: {
			auth: {
				isAuthenticated,
				isLoading: false,
			},
			queryClient,
		},
		history: createMemoryHistory({
			initialEntries: [path],
		}),
	})

	const rendered = render(
		<ConvexProvider client={convexClient}>
			<QueryClientProvider client={queryClient}>
				<RouterProvider router={router} />
			</QueryClientProvider>
		</ConvexProvider>,
	)

	return { ...rendered, queryClient, router }
}
