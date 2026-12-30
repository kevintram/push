import { createRouter } from '@tanstack/react-router'

import { LoadingIndicator } from '~/components/LoadingIndicator'
import { queryClient } from '~/lib/convex'
import { isCardLink } from '~/modules/reps/utils/cardLinkOptions'

import { NotFoundPage } from './pages/NotFoundPage'
import { routeTree } from './routeTree.gen'

export const router = createRouter({
	routeTree,

	context: {
		auth: undefined!,
		queryClient,
	},

	defaultPreload: 'intent',
	defaultPreloadStaleTime: 0,

	defaultNotFoundComponent: NotFoundPage,

	defaultPendingComponent: LoadingIndicator,
	defaultPendingMs: 200,
	defaultPendingMinMs: 200,

	// A link to a card scrolls to the card instead; see `useLinkedCard`.
	scrollRestoration: ({ location }) => !isCardLink(location),
})

declare module '@tanstack/react-router' {
	interface Register {
		router: typeof router
	}
}
