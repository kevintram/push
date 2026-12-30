import { Menu } from '@base-ui/react/menu'
import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { fontSizes, radii, spacing } from '~/styles/tokens.stylex'

import { DropdownMenuItemTrailing } from './DropdownMenuItemTrailing'
import { menuVars } from './menu.stylex'

export interface DropdownMenuItemProps extends Omit<
	React.ComponentProps<typeof Menu.Item>,
	'className' | 'style'
> {
	// Leading glyph. When any item in the menu has one, every item's label
	// starts past the icon column.
	icon?: React.ReactNode
	/** `danger` marks an action that destroys something. */
	variant?: 'default' | 'danger'
	/** Content in the trailing column, aligned across the menu's rows. */
	trailing?: React.ReactNode
}

const styles = stylex.create({
	item: {
		paddingBlock: spacing.s6,
		paddingInlineEnd: spacing.s8,
		paddingInlineStart: menuVars.labelInsetStart,

		alignItems: 'center',
		columnGap: spacing.s8,
		display: 'flex',
		position: 'relative',

		borderRadius: radii.s6,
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
	danger: {
		color: {
			default: colorsSemantic.textDanger,
			':is([data-highlighted])': colorsSemantic.textDanger,
			':active': colorsSemantic.textDanger,
		},
	},
	innerContainer: {
		gap: spacing.s8,
		alignItems: 'center',
		display: 'flex',
		flexGrow: 1,
	},
	content: {
		alignItems: 'center',
		columnGap: spacing.s8,
		display: 'inline-flex',
	},
	disabled: {
		opacity: 0.5,
		pointerEvents: 'none',
	},
	icon: {
		alignItems: 'center',
		display: 'flex',
		insetInlineStart: spacing.s8,
		justifyContent: 'center',
		position: 'absolute',
	},
})

export function DropdownMenuItem({
	disabled,
	children,
	icon,
	trailing,
	variant = 'default',
	...props
}: DropdownMenuItemProps) {
	return (
		<Menu.Item
			disabled={disabled}
			{...stylex.props(
				styles.item,
				focusRing.inside,
				variant === 'danger' && styles.danger,
				disabled && styles.disabled,
			)}
			{...props}
		>
			{icon && (
				<span data-menu-icon='' {...stylex.props(styles.icon)}>
					{icon}
				</span>
			)}
			<div {...stylex.props(styles.innerContainer)}>
				<span {...stylex.props(styles.content)}>{children}</span>
				{trailing != null && (
					<DropdownMenuItemTrailing>
						{trailing}
					</DropdownMenuItemTrailing>
				)}
			</div>
		</Menu.Item>
	)
}
