import * as stylex from '@stylexjs/stylex'

import { currentColorTints } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	fontWeights,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'

export interface KbdProps extends Omit<
	React.ComponentProps<'kbd'>,
	'className' | 'style'
> {
	xstyle?: stylex.StyleXStyles
}

const styles = stylex.create({
	// Tinted from the surrounding text color, so a key reads the same on any
	// surface: a tooltip, a highlighted menu row, or an inverse toolbar.
	root: {
		paddingInline: spacing.s4,

		borderRadius: radii.s6,
		alignItems: 'center',
		backgroundColor: currentColorTints.surfaceSubtle,
		blockSize: '20px',
		color: currentColorTints.textSecondary,
		columnGap: spacing.s4,
		display: 'inline-flex',
		fontFamily: 'inherit',
		fontSize: fontSizes.xs,
		fontWeight: fontWeights.medium,
		inlineSize: 'fit-content',
		justifyContent: 'center',
		lineHeight: lineHeights.single,
		minInlineSize: '20px',
		pointerEvents: 'none',
		userSelect: 'none',
		whiteSpace: 'nowrap',
	},
})

export function Kbd({ xstyle, ...props }: KbdProps) {
	return (
		<kbd
			data-slot='kbd'
			{...stylex.props(styles.root, xstyle)}
			{...props}
		/>
	)
}
