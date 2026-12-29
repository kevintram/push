import * as stylex from '@stylexjs/stylex'
import { MessageCircleQuestionMark } from 'lucide-react'

import { a11y } from '~/styles/a11y'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	iconSizes,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'
import { formatShortDate } from '~/utils/date'

import { useRepActions } from '../hooks/useRepActions'
import type { Rep } from '../types/rep.types'
import { DeleteRepDialog } from './DeleteRepDialog'
import { RatingIcon } from './RatingIcon'
import { ratings } from './repRatings'
import { RepRowMenu } from './RepRowMenu'
import { RepStrength } from './RepStrength'

const styles = stylex.create({
	// Lines up with the other rows on `RepTimeline`'s columns.
	rep: {
		alignItems: 'center',
		columnGap: 'inherit',
		display: 'grid',
		gridColumnEnd: '-1',
		gridColumnStart: '1',
		gridTemplateColumns: 'subgrid',
		paddingInlineEnd: spacing.s8,

		blockSize: '28px',

		color: colorsSemantic.textPrimary,
		fontSize: fontSizes.sm,
		fontVariantNumeric: 'tabular-nums',
		whiteSpace: 'nowrap',
	},
	// Everything but the rail, whose labels sit between rows, where a highlight
	// would cut through them.
	opener: {
		alignItems: 'center',
		columnGap: 'inherit',
		display: 'grid',
		gridColumnEnd: '-2',
		gridColumnStart: '1',
		gridTemplateColumns: 'subgrid',
		paddingInlineEnd: spacing.s2,
		paddingInlineStart: spacing.s8,
		// Contains the trigger's stretched highlight.
		position: 'relative',

		blockSize: '100%',
	},
	// Stretched over the opener, so all of it opens the rep, and drawn as its
	// highlight and focus ring.
	trigger: {
		padding: 0,

		fontFamily: 'inherit',
		fontSize: 'inherit',
		textAlign: 'start',

		borderWidth: 0,
		backgroundColor: colorsSemantic.surfaceTransparent,
		color: 'inherit',
		cursor: 'pointer',
		outlineStyle: 'none',

		'::after': {
			inset: 0,
			content: '""',
			position: 'absolute',

			borderRadius: radii.s8,
			backgroundColor: {
				default: colorsSemantic.surfaceTransparent,
				[stylex.when.ancestor(':hover')]:
					colorsSemantic.surfaceTransparentHover,
			},

			outlineColor: {
				default: colorsSemantic.surfaceTransparent,
				':focus-visible': colorsSemantic.borderFocus,
			},
			outlineOffset: '-2px',
			outlineStyle: 'solid',
			outlineWidth: '2px',
		},
	},
	raised: {
		position: 'relative',
		zIndex: 1,
	},
	rating: { display: 'flex' },
	// Drops the line box around the signal, which would sit it off center.
	strength: { display: 'flex' },
	guess: {
		blockSize: iconSizes.xs,
		color: colorsSemantic.textTertiary,
		display: 'block',
		inlineSize: iconSizes.xs,
	},
	timing: {
		blockSize: '100%',
		columnGap: spacing.s4,
		display: 'flex',
	},
	// The rep's dot, with the rail running in and out of it.
	marker: {
		alignItems: 'center',
		display: 'flex',
		flexDirection: 'column',
		inlineSize: '7px',
	},
	dot: {
		borderRadius: radii.full,
		backgroundColor: colorsSemantic.textTertiary,
		blockSize: '7px',
		flexShrink: 0,
		inlineSize: '7px',
	},
	rail: {
		borderInlineStartColor: colorsSemantic.borderSubtle,
		borderInlineStartStyle: 'solid',
		borderInlineStartWidth: '2px',
		flexBasis: 0,
		flexGrow: 1,
	},
	// Leads from the last rep to today. Reaches past the row to be as long as the
	// line between two dots.
	pendingRail: {
		borderInlineStartColor: colorsSemantic.borderPrimary,
		borderInlineStartStyle: 'dashed',
		flexBasis: spacing.s10,
		marginBlockStart: `calc(${spacing.s10} * -1)`,
	},
	noRail: { borderInlineStartColor: colorsSemantic.surfaceTransparent },
	// Centered on the row's top edge, halfway to the dot above.
	days: {
		alignSelf: 'flex-start',
		color: colorsSemantic.textTertiary,
		fontSize: fontSizes.xs,
		lineHeight: lineHeights.single,
		minInlineSize: '22px',
		translate: '0 -50%',
	},
})

type RepTimelineItemProps = {
	rep: Rep
	today: DateString
	onOpen: () => void
	isNewest: boolean
	isOldest: boolean
	/** Days from this rep to the one after it, or to today for the newest. */
	daysToNext: number
}

/** One rep in `RepTimeline`, with the time that has passed since it. */
export function RepTimelineItem({
	rep,
	today,
	onOpen,
	isNewest,
	isOldest,
	daysToNext,
}: RepTimelineItemProps) {
	const deletion = useRepActions(rep)
	const hasDays = daysToNext > 0

	return (
		<li {...stylex.props(styles.rep)}>
			<div {...stylex.props(styles.opener, stylex.defaultMarker())}>
				<span {...stylex.props(styles.rating)}>
					<RatingIcon rating={rep.rating} />
					<span {...stylex.props(a11y.visuallyHidden)}>
						{ratings[rep.rating].label}
					</span>
				</span>
				<button
					aria-haspopup='dialog'
					onClick={onOpen}
					type='button'
					{...stylex.props(styles.trigger)}
				>
					<span {...stylex.props(a11y.visuallyHidden)}>
						Open rep from{' '}
					</span>
					<time dateTime={rep.date}>
						{formatShortDate(rep.date as DateString, today)}
					</time>
				</button>
				<span>
					{rep.guess.trim() ? (
						<>
							<MessageCircleQuestionMark
								aria-hidden='true'
								{...stylex.props(styles.guess)}
							/>
							<span {...stylex.props(a11y.visuallyHidden)}>
								Has a guess
							</span>
						</>
					) : null}
				</span>
				<span
					// Above the trigger for its tooltip, so it forwards clicks.
					onClick={onOpen}
					{...stylex.props(styles.strength, styles.raised)}
				>
					{rep.stabilityAfter != null ? (
						<RepStrength rep={rep} size='micro' />
					) : null}
				</span>
				<span {...stylex.props(styles.raised)}>
					<RepRowMenu
						onDelete={() => deletion.setIsDeleteDialogOpen(true)}
					/>
				</span>
			</div>
			<span {...stylex.props(styles.timing)}>
				<span {...stylex.props(styles.marker)}>
					<span
						{...stylex.props(
							styles.rail,
							isNewest &&
								(hasDays ? styles.pendingRail : styles.noRail),
						)}
					/>
					<span {...stylex.props(styles.dot)} />
					<span
						{...stylex.props(
							styles.rail,
							isOldest && styles.noRail,
						)}
					/>
				</span>
				<span {...stylex.props(styles.days)}>
					{hasDays ? (
						<>
							{daysToNext}d
							<span {...stylex.props(a11y.visuallyHidden)}>
								{isNewest ? ' ago' : ' before the next rep'}
							</span>
						</>
					) : null}
				</span>
			</span>
			<DeleteRepDialog {...deletion} />
		</li>
	)
}
