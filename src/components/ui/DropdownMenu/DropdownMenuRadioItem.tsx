import { Menu } from '@base-ui/react/menu'
import * as stylex from '@stylexjs/stylex'
import { Circle } from 'lucide-react'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, radii, spacing } from '~/styles/tokens.stylex'

// A mark inside the control rather than a glyph beside text, so it sits
// outside the iconSizes scale.
const RADIO_DOT_SIZE = '0.5rem' // 8px

import { DropdownMenuItemTrailing } from './DropdownMenuItemTrailing'

const styles = stylex.create({
	item: {
		paddingBlock: spacing.sm,
		paddingInlineEnd: spacing.sm,
		paddingInlineStart: spacing['2xl'],

		alignItems: 'center',
		display: 'flex',
		position: 'relative',

		borderRadius: radii.xs,
		outline: 'none',
		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			':is([data-highlighted])': colorsSemantic.surfaceTransparentHover,
		},
		color: {
			default: colorsSemantic.textInteractive,
			':is([data-highlighted])': colorsSemantic.textInteractiveHover,
			':active': colorsSemantic.textInteractiveActive,
		},
		cursor: 'default',
		fontSize: fontSizes.sm,
		userSelect: 'none',
		whiteSpace: 'nowrap',
	},
	innerContainer: {
		gap: spacing.sm,
		alignItems: 'center',
		display: 'flex',
		flexGrow: 1,
	},
	content: {
		alignItems: 'center',
		columnGap: spacing.sm,
		display: 'inline-flex',
	},
	disabled: {
		opacity: 0.5,
		pointerEvents: 'none',
	},
	indicator: {
		alignItems: 'center',
		display: 'flex',
		insetInlineStart: spacing.sm,
		justifyContent: 'center',
		position: 'absolute',
	},
	slot: {
		alignItems: 'center',
		display: 'inline-flex',
		flexShrink: 0,
		justifyContent: 'center',
	},
})

export interface DropdownMenuRadioItemProps extends Omit<
	React.ComponentProps<typeof Menu.RadioItem>,
	'className' | 'style' | 'prefix'
> {
	prefix?: React.ReactNode
	/** Content in the trailing column, aligned across the menu's rows. */
	trailing?: React.ReactNode
}

export function DropdownMenuRadioItem({
	children,
	disabled,
	prefix,
	trailing,
	...props
}: DropdownMenuRadioItemProps) {
	return (
		<Menu.RadioItem
			disabled={disabled}
			{...stylex.props(styles.item, disabled && styles.disabled)}
			{...props}
		>
			<Menu.RadioItemIndicator {...stylex.props(styles.indicator)}>
				<Circle aria-hidden fill='currentColor' size={RADIO_DOT_SIZE} />
			</Menu.RadioItemIndicator>
			<div {...stylex.props(styles.innerContainer)}>
				{prefix && <span {...stylex.props(styles.slot)}>{prefix}</span>}
				<span {...stylex.props(styles.content)}>{children}</span>
				{trailing != null && (
					<DropdownMenuItemTrailing>
						{trailing}
					</DropdownMenuItemTrailing>
				)}
			</div>
		</Menu.RadioItem>
	)
}
