import * as stylex from '@stylexjs/stylex'
import { MessageCircleQuestionMark } from 'lucide-react'

import { a11y } from '~/styles/a11y'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, iconSizes, radii, spacing } from '~/styles/tokens.stylex'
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
	line: {
		columnGap: 'inherit',
		display: 'grid',
		gridColumnEnd: '-1',
		gridColumnStart: '1',
		gridTemplateColumns: 'subgrid',
	},
	inset: { paddingInline: spacing.s8 },
	gap: {
		alignItems: 'center',

		blockSize: '18px',

		color: colorsSemantic.textTertiary,
		fontSize: fontSizes.xs,
		fontVariantNumeric: 'tabular-nums',
	},
	gapLabel: { gridColumnEnd: '-1', gridColumnStart: '2' },
	rep: {
		borderRadius: radii.s8,
		alignItems: 'center',
		// Contains the trigger's stretched highlight.
		position: 'relative',

		blockSize: '32px',

		color: colorsSemantic.textPrimary,
		fontSize: fontSizes.sm,
		fontVariantNumeric: 'tabular-nums',
		whiteSpace: 'nowrap',
	},
	// The rail's cell: the rating with the rail running in and out of it.
	marker: {
		alignItems: 'center',
		blockSize: '100%',
		display: 'flex',
		flexDirection: 'column',
		inlineSize: iconSizes.sm,
	},
	rail: {
		borderInlineStartColor: colorsSemantic.borderPrimary,
		borderInlineStartStyle: 'solid',
		borderInlineStartWidth: '2px',
		flexBasis: 0,
		flexGrow: 1,
	},
	// Leads from the last rep to today.
	pendingRail: { borderInlineStartStyle: 'dashed' },
	noRail: { borderInlineStartColor: colorsSemantic.surfaceTransparent },
	// Drops the line box around the signal, which would sit it off center.
	strength: { display: 'flex' },
	raised: {
		position: 'relative',
		zIndex: 1,
	},
	// Stretched over the row, so the whole row opens the rep, and drawn as its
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
	guess: {
		blockSize: iconSizes.xs,
		color: colorsSemantic.textTertiary,
		display: 'block',
		inlineSize: iconSizes.xs,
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

/** One rep in `RepTimeline`, under the time that has passed since it. */
export function RepTimelineItem({
	rep,
	today,
	onOpen,
	isNewest,
	isOldest,
	daysToNext,
}: RepTimelineItemProps) {
	const deletion = useRepActions(rep)
	const date = formatShortDate(rep.date as DateString, today)
	const hasGap = daysToNext > 0
	const railAbove = [
		styles.rail,
		isNewest && styles.pendingRail,
		isNewest && !hasGap && styles.noRail,
	]

	return (
		<li {...stylex.props(styles.line)}>
			{hasGap ? (
				<div {...stylex.props(styles.line, styles.inset, styles.gap)}>
					<span {...stylex.props(styles.marker)}>
						<span {...stylex.props(railAbove)} />
					</span>
					<span {...stylex.props(styles.gapLabel)}>
						{daysToNext}d{isNewest ? ' ago' : null}
					</span>
				</div>
			) : null}
			<div
				{...stylex.props(
					styles.line,
					styles.inset,
					styles.rep,
					stylex.defaultMarker(),
				)}
			>
				<span {...stylex.props(styles.marker)}>
					<span {...stylex.props(railAbove)} />
					<RatingIcon rating={rep.rating} />
					<span {...stylex.props(a11y.visuallyHidden)}>
						{ratings[rep.rating].label}
					</span>
					<span
						{...stylex.props(
							styles.rail,
							isOldest && styles.noRail,
						)}
					/>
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
					<time dateTime={rep.date}>{date}</time>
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
			<DeleteRepDialog {...deletion} />
		</li>
	)
}
