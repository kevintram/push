import * as stylex from '@stylexjs/stylex'

import { a11y } from '~/styles/a11y'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { iconSizes, spacing } from '~/styles/tokens.stylex'

const styles = stylex.create({
	container: {
		alignItems: 'center',
		color: colorsSemantic.textSecondary,
		columnGap: spacing.s4,
		display: 'inline-flex',
		fontVariantNumeric: 'tabular-nums',
		whiteSpace: 'nowrap',
	},
	icon: {
		blockSize: iconSizes.xs,
		flexShrink: 0,
		inlineSize: iconSizes.xs,
	},
	square: { fill: colorsSemantic.surfaceTransparentActive },
	check: {
		fill: 'none',
		stroke: colorsSemantic.textSecondary,
		strokeLinecap: 'round',
		strokeLinejoin: 'round',
		strokeWidth: '2.75',
	},
})

/** How many reps a card has, beside a gray version of the rating icons. */
export function RepCount({ count }: { count: number }) {
	return (
		<span {...stylex.props(styles.container)}>
			<svg
				aria-hidden='true'
				viewBox='0 0 24 24'
				{...stylex.props(styles.icon)}
			>
				<rect
					height={22}
					rx={7.5}
					width={22}
					x={1}
					y={1}
					{...stylex.props(styles.square)}
				/>
				<path
					d='M17.5 8.25 9.94 15.81 6.5 12.38'
					{...stylex.props(styles.check)}
				/>
			</svg>
			{count}
			<span {...stylex.props(a11y.visuallyHidden)}>
				{count === 1 ? ' rep' : ' reps'}
			</span>
		</span>
	)
}
