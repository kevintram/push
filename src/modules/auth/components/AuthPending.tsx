import { useClerk } from '@clerk/react'
import * as stylex from '@stylexjs/stylex'

import { LoadingIndicator } from '~/components/LoadingIndicator'
import { Button } from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'

import { useElapsed } from '../hooks/useElapsed'
import { AuthProblem } from './AuthProblem'

const SPINNER_AFTER_MS = 500
const UNVERIFIED_AFTER_MS = 10_000

const styles = stylex.create({
	page: {
		display: 'flex',

		blockSize: '100svh',

		backgroundColor: colorsSemantic.surfaceSunken,
	},
})

type AuthPendingProps = {
	/** Whether Clerk has a session, leaving only Convex to accept it. */
	isSignedIn: boolean
}

/**
 * Waits for Clerk, then for Convex. Convex normally accepts a new session a
 * moment after Clerk creates it, so only a long wait counts as a refusal.
 */
export function AuthPending({ isSignedIn }: AuthPendingProps) {
	const { signOut } = useClerk()
	const showSpinner = useElapsed(SPINNER_AFTER_MS)
	const isUnverified = useElapsed(UNVERIFIED_AFTER_MS, isSignedIn)

	if (isUnverified) {
		return (
			<AuthProblem
				message='Check your connection and try again. If that doesn’t help, sign out and back in.'
				title='We couldn’t verify your session'
			>
				<Button
					size='large'
					variant='secondary'
					onClick={() => {
						// Clerk drops the session before a failed sign-out
						// throws, so only a reload gets it back.
						void signOut().catch(() => window.location.reload())
					}}
				>
					Sign out
				</Button>
			</AuthProblem>
		)
	}

	return (
		<main {...stylex.props(styles.page)}>
			{showSpinner && <LoadingIndicator />}
		</main>
	)
}
