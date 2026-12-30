import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { fontSizes, radii, spacing } from '~/styles/tokens.stylex'

import { FadeText } from '../FadeText'
import { useTreeItemContext } from './TreeItemContext'

export interface TreeItemLabelProps extends Omit<
	useRender.ComponentProps<'button'>,
	'className' | 'style'
> {
	xstyle?: stylex.StyleXStyles
}

const styles = stylex.create({
	label: {
		borderWidth: 0,
		paddingBlock: 0,
		textDecoration: 'none',
		alignItems: 'center',
		// Fills the row so the whole row height is clickable.
		alignSelf: 'stretch',
		backgroundColor: colorsSemantic.surfaceTransparent,
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
		},
		cursor: 'pointer',
		display: 'flex',
		fontFamily: 'inherit',
		fontSize: fontSizes.sm,
		paddingInlineEnd: spacing.s4,
		paddingInlineStart: spacing.s0,
		textAlign: 'start',

		// The focus ring, around the whole row.
		'::after': {
			inset: 0,
			content: '""',
			pointerEvents: 'none',
			position: 'absolute',

			borderRadius: radii.s10,
		},
	},
	selected: {
		color: colorsSemantic.textInteractiveActive,
	},
})

export function TreeItemLabel({
	children,
	render,
	xstyle,
	...props
}: TreeItemLabelProps) {
	const { selected } = useTreeItemContext()

	return useRender({
		defaultTagName: 'button',
		props: mergeProps<'button'>(
			{ type: render ? undefined : 'button' },
			stylex.props(
				styles.label,
				focusRing.stretched,
				selected && styles.selected,
				xstyle,
			),
			props,
			// The label keeps its focus ring, so only the text fades.
			{ children: <FadeText>{children}</FadeText> },
		),
		render,
		state: { slot: 'tree-item-label' },
	})
}
