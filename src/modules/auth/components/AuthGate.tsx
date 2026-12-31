import { useAuth, useClerk } from '@clerk/react'
import { useConvexAuth } from 'convex/react'
import type { ReactNode } from 'react'

import { useReloadOnUserChange } from '../hooks/useReloadOnUserChange'
import { AuthPending } from './AuthPending'
import { AuthProblem } from './AuthProblem'
import { SignInCard } from './SignInCard'

type AuthGateProps = {
	children: ReactNode
}

/** Holds routed UI until Convex has accepted the Clerk session. */
export function AuthGate({ children }: AuthGateProps) {
	const { isAuthenticated } = useConvexAuth()
	const { isLoaded, isSignedIn, userId } = useAuth()
	const { status } = useClerk()
	const isReloading = useReloadOnUserChange(userId)

	if (isAuthenticated && !isReloading) return children

	if (status === 'error') {
		return (
			<AuthProblem
				message='Check your connection, or allow this site in your ad blocker, then try again.'
				title='Can’t reach sign-in'
			/>
		)
	}

	// Asks Clerk, not Convex: its form redirects anyone already signed in, which
	// would loop if Convex were refusing the session.
	if (isLoaded && !isSignedIn) return <SignInCard />

	return <AuthPending isSignedIn={isSignedIn ?? false} />
}
