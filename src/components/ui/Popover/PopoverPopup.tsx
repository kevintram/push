import { Popover } from '@base-ui/react/popover'
import * as stylex from '@stylexjs/stylex'
import { HotkeysProvider } from '@tanstack/react-hotkeys'
import { useId, useState } from 'react'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { radii, spacing } from '~/styles/tokens.stylex'

export interface PopoverPopupProps extends Omit<
	React.ComponentProps<typeof Popover.Popup>,
	'className' | 'style'
> {
	align?: React.ComponentProps<typeof Popover.Positioner>['align']
	alignOffset?: React.ComponentProps<typeof Popover.Positioner>['alignOffset']
	anchor?: React.ComponentProps<typeof Popover.Positioner>['anchor']
	collisionAvoidance?: React.ComponentProps<
		typeof Popover.Positioner
	>['collisionAvoidance']
	/**
	 * Fills the bottom of a narrow screen instead of sitting by the anchor.
	 * Pass the same value as the popover's `modal`.
	 */
	sheet?: boolean
	side?: React.ComponentProps<typeof Popover.Positioner>['side']
	sideOffset?: React.ComponentProps<typeof Popover.Positioner>['sideOffset']
	xstyle?: stylex.StyleXStyles
}

const styles = stylex.create({
	positioner: { zIndex: 50 },
	// Important, to beat the inline position worked out from the anchor.
	sheetPositioner: {
		insetInline: '0 !important',
		insetBlockEnd: '0 !important',
		insetBlockStart: 'auto !important',
		transform: 'none !important',
	},
	popup: {
		padding: spacing.s16,

		borderColor: colorsSemantic.borderPrimary,
		borderRadius: radii.s12,
		borderStyle: 'solid',
		borderWidth: '1px',
		outline: 'none',
		backgroundColor: colorsSemantic.surfaceRaised,
		boxShadow: `0 8px 24px ${colorsSemantic.shadowPrimary}`,
		color: colorsSemantic.textPrimary,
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
			default: '120ms',
			'@media (prefers-reduced-motion: reduce)': '0ms',
		},
		transitionProperty: 'opacity, transform',
		transitionTimingFunction: 'ease-out',
	},
	sheet: {
		borderInlineWidth: 0,
		borderBlockEndWidth: 0,
		borderEndEndRadius: 0,
		borderEndStartRadius: 0,
		borderStartEndRadius: radii.s16,
		borderStartStartRadius: radii.s16,
		boxSizing: 'border-box',
		inlineSize: '100%',
		maxInlineSize: 'none',
		// Clears the phone's home indicator.
		paddingBlockEnd: spacing.s32,
		transform: {
			default: 'translateY(0)',
			':is([data-starting-style], [data-ending-style])':
				'translateY(100%)',
		},
	},
})

/**
 * A popover's positioned popup. While focus is inside, it owns the keyboard:
 * page hotkeys are suspended, so a key pressed here can't act on the page
 * behind it. A hover popover without focus leaves them alone.
 *
 * It renders only while the popover is open, so its focus state starts fresh
 * on every opening; a popup removed with focus inside gets no blur event.
 */
export function PopoverPopup({
	align = 'center',
	alignOffset,
	anchor,
	collisionAvoidance,
	sheet = false,
	side = 'bottom',
	sideOffset = 4,
	xstyle,
	onBlur,
	onFocus,
	...props
}: PopoverPopupProps) {
	const scope = `popover-${useId()}`
	const [hasFocus, setHasFocus] = useState(false)

	return (
		<HotkeysProvider scope={scope} exclusive enabled={hasFocus}>
			<Popover.Positioner
				align={align}
				alignOffset={alignOffset}
				anchor={anchor}
				collisionAvoidance={collisionAvoidance}
				positionMethod={sheet ? 'fixed' : 'absolute'}
				side={side}
				sideOffset={sideOffset}
				{...stylex.props(
					styles.positioner,
					sheet && styles.sheetPositioner,
				)}
			>
				<Popover.Popup
					{...stylex.props(
						styles.popup,
						xstyle,
						sheet && styles.sheet,
					)}
					{...props}
					onFocus={event => {
						setHasFocus(true)
						onFocus?.(event)
					}}
					onBlur={event => {
						const next = event.relatedTarget as Node | null
						if (!event.currentTarget.contains(next))
							setHasFocus(false)
						onBlur?.(event)
					}}
				/>
			</Popover.Positioner>
		</HotkeysProvider>
	)
}
