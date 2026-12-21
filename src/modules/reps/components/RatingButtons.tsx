import { RadioGroup } from '@base-ui/react/radio-group'
import * as stylex from '@stylexjs/stylex'
import { useHotkeys } from '@tanstack/react-hotkeys'
import { ChevronDown } from 'lucide-react'
import { Fragment, useImperativeHandle, useRef } from 'react'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	fontWeights,
	iconSizes,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'

import type { Rating } from '../types/rep.types'
import { RatingIcon } from './RatingIcon'
import { RatingMenu } from './RatingMenu'
import { RatingSegment } from './RatingSegment'
import { getRating, ratingChoices, unrated } from './repRatings'

// A 28px segment plus 4px padding on each side. The collapsed pill matches it.
const TRAY_BLOCK_SIZE = '36px'

// Measured on the control's own width, so the queue, the popover, and the
// dialog share the rules. As it narrows, `RatingSegment` drops the keys first,
// then the tray collapses into a menu. A local string, not a shared constant:
// StyleX can leave an imported at-rule key unresolved in dev, emitting invalid
// CSS.
const collapsed = '@container (width < 320px)'

const styles = stylex.create({
	root: {
		containerType: 'inline-size',
		flexShrink: 0,
	},
	disabled: {
		opacity: 0.5,
	},
	// The collapsed tray: the current rating, opening a menu of every choice.
	pill: {
		borderRadius: radii.full,
		borderStyle: 'none',
		paddingBlock: 0,
		paddingInline: spacing.s12,

		gap: spacing.s8,
		alignItems: 'center',
		blockSize: TRAY_BLOCK_SIZE,
		display: {
			[collapsed]: 'inline-flex',
			default: 'none',
		},

		backgroundColor: colorsSemantic.surfaceTertiary,
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
		},
		cursor: {
			default: 'pointer',
			':disabled': 'not-allowed',
		},
		outlineColor: {
			default: colorsSemantic.surfaceTransparent,
			':focus-visible': colorsSemantic.borderFocus,
		},
		outlineOffset: '2px',
		outlineStyle: 'solid',
		outlineWidth: '2px',
		transitionDuration: {
			default: '125ms',
			'@media (prefers-reduced-motion: reduce)': '1ms',
		},
		transitionProperty: 'color',
		userSelect: 'none',
	},
	chevron: {
		color: colorsSemantic.textSecondary,
	},
	pillLabel: {
		color: colorsSemantic.textPrimary,
		fontSize: fontSizes.sm,
		fontWeight: fontWeights.medium,
		lineHeight: lineHeights.single,
		whiteSpace: 'nowrap',
	},
	tray: {
		paddingBlock: 0,
		paddingInline: spacing.s4,

		borderRadius: radii.full,
		alignItems: 'center',
		backgroundColor: colorsSemantic.surfaceTertiary,
		blockSize: TRAY_BLOCK_SIZE,
		display: {
			[collapsed]: 'none',
			default: 'flex',
		},
	},
	// Between every pair of segments, like tabs. It hides beside the checked
	// segment but keeps its space, so the segments never shift.
	separator: {
		backgroundColor: colorsSemantic.borderPrimary,
		blockSize: '16px',
		flexShrink: 0,
		inlineSize: '1px',
		transitionDuration: {
			default: '125ms',
			'@media (prefers-reduced-motion: reduce)': '1ms',
		},
		transitionProperty: 'opacity',
	},
	separatorHidden: {
		opacity: 0,
	},
})

type RatingButtonsProps = {
	disabled?: boolean
	/**
	 * Where the rating keys listen, such as the whole modal around the tray.
	 * Typing in a text field inside it never picks a rating. Defaults to the
	 * whole page.
	 */
	hotkeyTarget?: HTMLElement | React.RefObject<HTMLElement | null> | null
	onSetRating: (rating: Rating) => void
	rating: Rating | undefined
	/**
	 * Focuses the selected option, the group's tab stop, or the menu's trigger
	 * while the tray is collapsed.
	 */
	ref?: React.Ref<Pick<HTMLElement, 'focus'>>
	xstyle?: stylex.StyleXStyles
}

/**
 * Every rating as a segment of one tray, divided like tabs. Narrow, the
 * segments drop their keys, and below that the whole tray collapses into a
 * menu. While focus is in `hotkeyTarget`, each choice's key picks it.
 */
export function RatingButtons({
	disabled = false,
	hotkeyTarget,
	onSetRating,
	rating,
	ref,
	xstyle,
}: RatingButtonsProps) {
	const pick = (next: Rating) => {
		if (next !== rating) onSetRating(next)
	}

	const checkedRef = useRef<HTMLElement>(null)
	const pillRef = useRef<HTMLButtonElement>(null)
	// Only one of the two shows. A hidden element refuses focus, so the pill
	// takes it whenever the checked segment can't.
	useImperativeHandle(ref, () => ({
		focus: options => {
			checkedRef.current?.focus(options)
			if (document.activeElement !== checkedRef.current)
				pillRef.current?.focus(options)
		},
	}))

	useHotkeys(
		ratingChoices.map(choice => ({
			hotkey: choice.hotkey,
			callback: () => pick(choice.value),
		})),
		{ enabled: !disabled, target: hotkeyTarget },
	)

	return (
		<div
			{...stylex.props(styles.root, disabled && styles.disabled, xstyle)}
		>
			<RadioGroup
				aria-label='Rating'
				disabled={disabled}
				onValueChange={next => pick(next as Rating)}
				// An unrated rep matches no choice, so none is checked.
				value={rating ?? ''}
				{...stylex.props(styles.tray)}
			>
				{ratingChoices.map(({ value }, index) => {
					const checked = value === rating
					const previousChecked =
						index > 0 && ratingChoices[index - 1]?.value === rating
					// The group's tab stop: the checked choice, or the first
					// while unrated.
					const isTabStop =
						checked || (rating === undefined && index === 0)
					return (
						<Fragment key={value}>
							{index > 0 ? (
								<span
									aria-hidden='true'
									{...stylex.props(
										styles.separator,
										(checked || previousChecked) &&
											styles.separatorHidden,
									)}
								/>
							) : null}
							<RatingSegment
								checked={checked}
								rating={value}
								ref={isTabStop ? checkedRef : undefined}
							/>
						</Fragment>
					)
				})}
			</RadioGroup>
			<RatingMenu
				disabled={disabled}
				onSetRating={onSetRating}
				rating={rating}
				trigger={
					<button
						ref={pillRef}
						type='button'
						{...stylex.props(styles.pill)}
					/>
				}
			>
				{rating ? (
					<RatingIcon rating={rating} />
				) : (
					<unrated.Icon aria-hidden='true' size={iconSizes.sm} />
				)}
				<span {...stylex.props(styles.pillLabel)}>
					{(getRating(rating) ?? unrated).label}
				</span>
				<ChevronDown
					aria-hidden='true'
					size={iconSizes.xs}
					{...stylex.props(styles.chevron)}
				/>
			</RatingMenu>
		</div>
	)
}
