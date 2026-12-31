import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { RouterProvider } from '@tanstack/react-router'

import { Toaster, TooltipProvider } from '~/components/ui'
import { queryClient } from '~/lib/convex'
import { AuthGate } from '~/modules/auth/components/AuthGate'
import { AuthProvider } from '~/modules/auth/components/AuthProvider'

import { router } from './router'

const showDevtools = import.meta.env.DEV && !import.meta.env.VITEST

export function App() {
	return (
		<AuthProvider>
			<QueryClientProvider client={queryClient}>
				<TooltipProvider>
					{/*
					 * Above the router, so nothing loads until sign-in is done.
					 * If we ever add public routes, move auth back into router context
					 * with a pathless `_authenticated.tsx` layout route and `beforeLoad`
					 * guard rather than adding per-loader auth checks.
					 */}
					<AuthGate>
						<RouterProvider router={router} />
					</AuthGate>
				</TooltipProvider>
				<Toaster />
				{showDevtools && <ReactQueryDevtools />}
			</QueryClientProvider>
		</AuthProvider>
	)
}
