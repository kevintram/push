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

/** Replaces a page whose data was refused because the session had ended. */
export function SignedOutPage() {
	return (
		<div {...stylex.props(styles.page)}>
			<div role='alert' {...stylex.props(styles.text)}>
				<h1 {...stylex.props(styles.title)}>You’ve been signed out</h1>
				<p {...stylex.props(styles.message)}>
					Sign in again to get back to this page.
				</p>
			</div>
			{/* Reloading checks the session again and asks for a sign-in only
			if it really has ended. Either way it comes back to this page. */}
			<Button size='large' onClick={() => window.location.reload()}>
				Sign in
			</Button>
		</div>
	)
}
