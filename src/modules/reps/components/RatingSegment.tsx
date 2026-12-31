import { Radio } from '@base-ui/react/radio'
import * as stylex from '@stylexjs/stylex'
import { useRef, useState } from 'react'

import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui'
import { ariaKeyShortcuts } from '~/modules/shortcuts/ariaKeyShortcuts'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import {
	fontSizes,
	fontWeights,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'

import type { Rating } from '../types/rep.types'
import { RatingIcon } from './RatingIcon'
import { ratings } from './repRatings'

// Measured on the whole tray; see `RatingButtons`. Local strings, not shared
// constants: StyleX can leave an imported at-rule key unresolved in dev,
// emitting invalid CSS.
const noKeys = '@container (width < 480px)'
// Close to the tray's minimum, the segments tighten so every label still fits.
const tight = '@container (width < 360px)'

const styles = stylex.create({
	segment: {
		borderRadius: radii.full,
		borderStyle: 'none',
		paddingBlock: 0,
		paddingInline: {
			default: spacing.s12,
			[tight]: spacing.s8,
		},

		alignItems: 'center',
		blockSize: '28px',
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		justifyContent: {
			default: 'space-between',
			[noKeys]: 'center',
		},
		minInlineSize: 0,

		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			':hover': colorsSemantic.surfaceTransparentHover,
		},
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
		},
		cursor: {
			default: 'pointer',
			':is([data-disabled], :disabled)': 'not-allowed',
		},
		fontSize: fontSizes.sm,
		fontWeight: fontWeights.regular,
		lineHeight: lineHeights.single,
		transitionDuration: {
			default: '125ms',
			'@media (prefers-reduced-motion: reduce)': '1ms',
		},
		transitionProperty: 'background-color, box-shadow, color',
		transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
		userSelect: 'none',
		whiteSpace: 'nowrap',
	},
	// A raised chip.
	checked: {
		backgroundColor: {
			default: colorsSemantic.surfaceInteractiveRaised,
			':hover': colorsSemantic.surfaceInteractiveRaised,
		},
		boxShadow: `0 1px 3px ${colorsSemantic.shadowStrong}`,
		color: {
			default: colorsSemantic.textPrimary,
			':hover': colorsSemantic.textPrimary,
		},
		fontWeight: fontWeights.medium,
	},
	label: {
		gap: {
			default: spacing.s8,
			[tight]: spacing.s4,
		},
		alignItems: 'center',
		display: 'inline-flex',
	},
	// Replaces the key's own `display` whole, so it restates `Kbd`'s value.
	key: {
		display: {
			default: 'inline-flex',
			[noKeys]: 'none',
		},
	},
})

type RatingSegmentProps = {
	checked: boolean
	disabled: boolean
	/** Makes the choice a button that calls this, instead of a radio. */
	onPick?: () => void
	rating: Rating
}

/**
 * One choice in the rating tray. While the tray is too narrow to show the
 * choice's key, a tooltip shows it instead.
 */
export function RatingSegment({
	checked,
	disabled,
	onPick,
	rating,
}: RatingSegmentProps) {
	const { hotkey, label } = ratings[rating]
	const keyRef = useRef<HTMLSpanElement>(null)
	const [isTooltipOpen, setIsTooltipOpen] = useState(false)
	const segmentProps = {
		'aria-keyshortcuts': ariaKeyShortcuts(hotkey),
		...stylex.props(
			styles.segment,
			focusRing.inside,
			checked && styles.checked,
		),
	}

	return (
		<Tooltip
			open={isTooltipOpen}
			onOpenChange={open => {
				// The tray's width decides whether the key shows, so ask the
				// rendered key rather than repeat the breakpoint here.
				const isKeyHidden =
					keyRef.current?.getClientRects().length === 0
				setIsTooltipOpen(open && isKeyHidden)
			}}
		>
			<TooltipTrigger
				render={
					onPick ? (
						<button
							disabled={disabled}
							onClick={onPick}
							type='button'
							{...segmentProps}
						/>
					) : (
						<Radio.Root value={rating} {...segmentProps} />
					)
				}
			>
				<span {...stylex.props(styles.label)}>
					<RatingIcon rating={rating} />
					{label}
				</span>
				<span
					aria-hidden='true'
					ref={keyRef}
					{...stylex.props(styles.key)}
				>
					<ShortcutKeys hotkey={hotkey} />
				</span>
			</TooltipTrigger>
			<TooltipContent>
				{label}
				<ShortcutKeys aria-hidden hotkey={hotkey} />
			</TooltipContent>
		</Tooltip>
	)
}
