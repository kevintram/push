import { SignIn } from '@clerk/react'
import * as stylex from '@stylexjs/stylex'

import { LoadingIndicator } from '~/components/LoadingIndicator'

import { signInAppearance } from '../utils/signInAppearance'
import { AuthCard } from './AuthCard'

const styles = stylex.create({
	// About the form's height, so the card barely moves when it arrives.
	loading: {
		display: 'flex',
		inlineSize: '100%',
		minBlockSize: '20rem',
	},
})

/** Clerk's form, for signing in and signing up. */
export function SignInCard() {
	// Clerk goes to `/` unless told to return here. Its steps live in the hash,
	// which has to be left out.
	const returnUrl = window.location.pathname + window.location.search

	return (
		<AuthCard>
			<SignIn
				withSignUp
				appearance={signInAppearance}
				fallback={
					<div {...stylex.props(styles.loading)}>
						<LoadingIndicator />
					</div>
				}
				fallbackRedirectUrl={returnUrl}
				routing='hash'
				signUpFallbackRedirectUrl={returnUrl}
			/>
		</AuthCard>
	)
}
