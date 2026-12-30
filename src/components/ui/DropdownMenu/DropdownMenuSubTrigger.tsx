import { Menu } from '@base-ui/react/menu'
import * as stylex from '@stylexjs/stylex'
import { ChevronRight } from 'lucide-react'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { fontSizes, iconSizes, radii, spacing } from '~/styles/tokens.stylex'

import { menuVars } from './menu.stylex'

export type DropdownMenuSubTriggerProps = Omit<
	React.ComponentProps<typeof Menu.SubmenuTrigger>,
	'className' | 'style'
>

const styles = stylex.create({
	trigger: {
		paddingBlock: spacing.s6,
		paddingInlineEnd: spacing.s8,
		paddingInlineStart: menuVars.labelInsetStart,

		alignItems: 'center',
		columnGap: spacing.s8,
		display: 'flex',

		borderRadius: radii.s6,
		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			':is([data-highlighted], [data-popup-open])':
				colorsSemantic.surfaceTransparentHover,
		},
		color: {
			default: colorsSemantic.textInteractive,
			':is([data-highlighted], [data-popup-open])':
				colorsSemantic.textInteractiveHover,
			':active': colorsSemantic.textInteractiveActive,
		},
		cursor: 'default',
		fontSize: fontSizes.sm,
		userSelect: 'none',
		whiteSpace: 'nowrap',
	},
	icon: {
		marginInlineStart: 'auto',
	},
})

export function DropdownMenuSubTrigger({
	children,
	...props
}: DropdownMenuSubTriggerProps) {
	return (
		<Menu.SubmenuTrigger
			{...stylex.props(styles.trigger, focusRing.inside)}
			{...props}
		>
			{children}
			<ChevronRight
				aria-hidden
				size={iconSizes.sm}
				{...stylex.props(styles.icon)}
			/>
		</Menu.SubmenuTrigger>
	)
}
