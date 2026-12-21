import { Tooltip } from '@base-ui/react/tooltip'
import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, radii, spacing } from '~/styles/tokens.stylex'

export interface TooltipContentProps extends Omit<
	React.ComponentProps<typeof Tooltip.Popup>,
	'className' | 'style'
> {
	align?: React.ComponentProps<typeof Tooltip.Positioner>['align']
	alignOffset?: React.ComponentProps<typeof Tooltip.Positioner>['alignOffset']
	side?: React.ComponentProps<typeof Tooltip.Positioner>['side']
	sideOffset?: React.ComponentProps<typeof Tooltip.Positioner>['sideOffset']
	xstyle?: stylex.StyleXStyles
}

const styles = stylex.create({
	positioner: { zIndex: 60 },
	popup: {
		paddingBlock: spacing.xs,
		paddingInline: spacing.sm,

		borderColor: colorsSemantic.borderPrimary,
		borderRadius: radii.xs,
		borderStyle: 'solid',
		borderWidth: '1px',
		alignItems: 'center',
		backgroundColor: colorsSemantic.surfaceRaised,
		boxShadow: `0 4px 12px ${colorsSemantic.shadowPrimary}`,
		color: colorsSemantic.textPrimary,
		columnGap: spacing.sm,
		display: 'flex',
		fontSize: fontSizes.sm,
		opacity: {
			default: 1,
			':is([data-starting-style], [data-ending-style])': 0,
		},
		transform: {
			default: 'scale(1)',
			':is([data-starting-style], [data-ending-style])': 'scale(0.96)',
		},
		transformOrigin: 'var(--transform-origin)',
		transitionDuration: {
			default: '100ms',
			'@media (prefers-reduced-motion: reduce)': '0ms',
		},
		transitionProperty: 'opacity, transform',
		transitionTimingFunction: 'ease-out',
		whiteSpace: 'nowrap',
	},
})

export function TooltipContent({
	align = 'center',
	alignOffset,
	role = 'tooltip',
	side = 'bottom',
	sideOffset = 4,
	xstyle,
	...props
}: TooltipContentProps) {
	return (
		<Tooltip.Portal>
			<Tooltip.Positioner
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				{...stylex.props(styles.positioner)}
			>
				<Tooltip.Popup
					role={role}
					{...stylex.props(styles.popup, xstyle)}
					{...props}
				/>
			</Tooltip.Positioner>
		</Tooltip.Portal>
	)
}
