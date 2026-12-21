import * as stylex from '@stylexjs/stylex'
import { CircleCheck } from 'lucide-react'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	fontWeights,
	graphicSizes,
	spacing,
} from '~/styles/tokens.stylex'

const styles = stylex.create({
	container: {
		alignItems: 'center',
		color: colorsSemantic.textPrimary,
		display: 'flex',
		flexDirection: 'column',
		flexGrow: 1,
		fontSize: fontSizes.md,
		fontWeight: fontWeights.medium,
		justifyContent: 'center',
		rowGap: spacing.s8,
	},
	icon: { color: colorsSemantic.textSuccess },
})

/** Takes the card's place once a review queue has no cards left. */
export function ReviewQueueEmpty() {
	return (
		<div {...stylex.props(styles.container)}>
			<CircleCheck
				aria-hidden='true'
				size={graphicSizes.md}
				{...stylex.props(styles.icon)}
			/>
			All caught up
		</div>
	)
}
