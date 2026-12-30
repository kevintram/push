import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'

import { Toaster, TooltipProvider } from '~/components/ui'
import { queryClient } from '~/lib/convex'
import { AuthProvider } from '~/modules/auth/components/AuthProvider'

import { AuthedRouterProvider } from './AuthedRouterProvider'

const showDevtools = import.meta.env.DEV && !import.meta.env.VITEST

export function App() {
	return (
		<AuthProvider>
			<QueryClientProvider client={queryClient}>
				<TooltipProvider>
					<AuthedRouterProvider />
				</TooltipProvider>
				<Toaster />
				{showDevtools && <ReactQueryDevtools />}
			</QueryClientProvider>
		</AuthProvider>
	)
}
