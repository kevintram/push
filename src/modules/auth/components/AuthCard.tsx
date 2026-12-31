import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { radii, spacing } from '~/styles/tokens.stylex'

const styles = stylex.create({
	page: {
		padding: spacing.s16,

		placeItems: 'center',
		display: 'grid',

		blockSize: '100svh',
		overflowY: 'auto',

		backgroundColor: colorsSemantic.surfaceSunken,
	},
	card: {
		padding: spacing.s32,

		display: 'grid',
		inlineSize: '100%',
		maxInlineSize: '26rem',

		borderColor: colorsSemantic.borderSubtle,
		borderRadius: radii.s16,
		borderStyle: 'solid',
		borderWidth: '1px',
		backgroundColor: colorsSemantic.surfacePrimary,
		boxShadow: `0 8px 24px ${colorsSemantic.shadowPrimary}`,
		color: colorsSemantic.textPrimary,
	},
})

type AuthCardProps = {
	children: ReactNode
}

/** The full-page card that everything shown before the app sits in. */
export function AuthCard({ children }: AuthCardProps) {
	return (
		<main {...stylex.props(styles.page)}>
			<div {...stylex.props(styles.card)}>{children}</div>
		</main>
	)
}
