import * as stylex from '@stylexjs/stylex'

import { Button } from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	fontWeights,
	lineHeights,
	spacing,
} from '~/styles/tokens.stylex'

const styles = stylex.create({
	page: {
		padding: spacing.s16,
		gap: spacing.s24,

		placeContent: 'center',
		placeItems: 'center',
		display: 'grid',
		textAlign: 'center',

		minBlockSize: '100%',
	},
	text: {
		gap: spacing.s8,
		display: 'grid',
	},
	title: {
		fontSize: fontSizes.lg,
		fontWeight: fontWeights.semibold,
		lineHeight: lineHeights.heading,
	},
	message: {
		color: colorsSemantic.textSecondary,
		lineHeight: lineHeights.body,
	},
})

/**
 * Shown inside the error boundary when Convex rejects a query as signed out
 * before `AuthGate` has torn down the app (e.g., a race as the session ends).
 *
 * Why this exists instead of redirecting to or rendering `SignInCard`:
 * - `AuthGate` sits above the router, so there is no `/sign-in` route to navigate to.
 * - Rendering Clerk's `<SignIn>` directly would loop if Clerk still thinks the
 *   user is signed in while Convex rejected the token (and would render inside `AppShell`).
 * - Auto-reloading without a user click would risk an infinite reload loop on a
 *   persistent Clerk/Convex token mismatch.
 */
export function SignedOutPage() {
	return (
		<div {...stylex.props(styles.page)}>
			<div role='alert' {...stylex.props(styles.text)}>
				<h1 {...stylex.props(styles.title)}>You’ve been signed out</h1>
				<p {...stylex.props(styles.message)}>
					Sign in again to get back to this page.
				</p>
			</div>
			{/* Reloading hands control back to `AuthGate`, which re-checks the session
			and shows `SignInCard` only if it actually ended—keeping the current URL. */}
			<Button size='large' onClick={() => window.location.reload()}>
				Sign in
			</Button>
		</div>
	)
}
