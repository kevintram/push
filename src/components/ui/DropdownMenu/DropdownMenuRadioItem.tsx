import { Menu } from '@base-ui/react/menu'
import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { fontSizes, fontWeights, radii, spacing } from '~/styles/tokens.stylex'

import { DropdownMenuItemTrailing } from './DropdownMenuItemTrailing'

const styles = stylex.create({
	item: {
		paddingBlock: spacing.s6,
		paddingInline: spacing.s8,

		alignItems: 'center',
		display: 'flex',
		position: 'relative',

		borderRadius: radii.s10,
		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			// The picked item is a raised chip, which stands in for a radio dot.
			':is([data-checked])': colorsSemantic.surfaceInteractiveRaised,
			':is([data-highlighted]:not([data-checked]))':
				colorsSemantic.surfaceTertiary,
		},
		boxShadow: {
			default: null,
			':is([data-checked])': `0 1px 3px ${colorsSemantic.shadowStrong}`,
		},
		color: colorsSemantic.textPrimary,
		cursor: 'default',
		fontSize: fontSizes.sm,
		fontWeight: {
			default: fontWeights.regular,
			':is([data-checked])': fontWeights.medium,
		},
		userSelect: 'none',
		whiteSpace: 'nowrap',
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
			{...stylex.props(
				styles.item,
				focusRing.inside,
				disabled && styles.disabled,
			)}
			{...props}
		>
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
