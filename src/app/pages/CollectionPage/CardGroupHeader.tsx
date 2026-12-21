import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'

import { tableHeaderStyles } from '~/modules/reps/components/tableHeaderStyles'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, fontWeights, spacing } from '~/styles/tokens.stylex'

const styles = stylex.create({
	// `SectionTitle` stretches its target over this header and draws its
	// highlight behind the text, which isolating the header keeps in front of
	// whatever sits behind the page.
	header: {
		marginBlockEnd: spacing.s4,
		paddingBlockEnd: spacing.s6,

		alignItems: 'flex-end',
		columnGap: spacing.s16,
		display: 'flex',
		isolation: 'isolate',
		position: 'relative',

		borderBlockEndColor: colorsSemantic.borderSubtle,
		borderBlockEndStyle: 'solid',
		borderBlockEndWidth: '1px',
	},
	title: {
		margin: 0,
		flexGrow: 1,
		minInlineSize: 0,

		color: colorsSemantic.textPrimary,
		fontSize: fontSizes.xl,
		fontWeight: fontWeights.semibold,
		letterSpacing: '-0.01em',
	},
	// Above a title stretched over the header, so they stay clickable.
	actions: {
		position: 'relative',
		zIndex: 2,
	},
})

type CardGroupHeaderProps = {
	title: ReactNode
	actions: ReactNode
}

/** A section's title and actions, ruled off from its cards. */
export function CardGroupHeader({ title, actions }: CardGroupHeaderProps) {
	return (
		<div data-collection-row {...stylex.props(styles.header)}>
			<h3 {...stylex.props(styles.title)}>{title}</h3>
			<div {...stylex.props(styles.actions, tableHeaderStyles.revealed)}>
				{actions}
			</div>
		</div>
	)
}
