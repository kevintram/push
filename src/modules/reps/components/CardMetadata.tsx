import * as stylex from '@stylexjs/stylex'
import { Calendar, Sparkles } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	fontWeights,
	iconSizes,
	spacing,
} from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'
import {
	formatAbsoluteDate,
	formatRelativeDate,
	getDueDateTone,
} from '~/utils/date'

import type { CardSrsState } from '../types/rep.types'
import { getLastRepDetails } from './repRatings'
import { StrengthSignal } from './StrengthSignal'

const styles = stylex.create({
	boundary: {
		containerType: 'inline-size',
		flexGrow: 1,
		flexShrink: 1,
		minWidth: 0,
	},
	container: {
		gap: {
			default: spacing.s24,
			'@container (max-width: 400px)': spacing.s12,
		},
		alignItems: 'center',
		display: 'flex',
		flexWrap: 'nowrap',

		overflow: 'hidden',

		fontSize: fontSizes.sm,
	},
	item: {
		gap: spacing.s4,
		alignItems: 'center',
		color: colorsSemantic.textSecondary,
		display: 'inline-flex',
		fontWeight: fontWeights.semibold,
		whiteSpace: 'nowrap',
	},
	strength: {
		display: {
			default: 'inline-flex',
			'@container (max-width: 400px)': 'none',
		},
	},
	overdue: {
		color: colorsSemantic.textDanger,
	},
	today: {
		color: colorsSemantic.textToday,
	},
})

/** Scheduling summary for a card, including its strength estimate. */
export function CardMetadata({
	lastRepAt,
	lastRating,
	nextDueAt,
	stability,
	today,
}: CardSrsState & { today: DateString }) {
	if (lastRepAt === null) {
		return (
			<div {...stylex.props(styles.boundary)}>
				<div {...stylex.props(styles.container)}>
					<Tooltip>
						<TooltipTrigger
							render={
								<span {...stylex.props(styles.item)}>
									<Sparkles
										aria-hidden='true'
										size={iconSizes.sm}
									/>
									New
								</span>
							}
						/>
						<TooltipContent>No reps yet</TooltipContent>
					</Tooltip>
				</div>
			</div>
		)
	}

	const dueTone = getDueDateTone(nextDueAt, today)
	const {
		Icon: RatingIcon,
		ariaLabel: lastRepLabel,
		tooltip: lastRepTooltip,
	} = getLastRepDetails(lastRepAt, lastRating)

	return (
		<div {...stylex.props(styles.boundary)}>
			<div {...stylex.props(styles.container)}>
				{nextDueAt !== null ? (
					<Tooltip>
						<TooltipTrigger
							render={
								<span
									{...stylex.props(
										styles.item,
										dueTone === 'overdue' && styles.overdue,
										dueTone === 'today' && styles.today,
									)}
								>
									<Calendar
										aria-hidden='true'
										size={iconSizes.sm}
									/>
									{`Due ${formatRelativeDate(nextDueAt, today)}`}
								</span>
							}
						/>
						<TooltipContent>
							{formatAbsoluteDate(nextDueAt)}
						</TooltipContent>
					</Tooltip>
				) : null}
				<Tooltip>
					<TooltipTrigger
						render={
							<span
								aria-label={lastRepLabel}
								{...stylex.props(
									styles.item,
									lastRepAt === today && styles.today,
								)}
							>
								{RatingIcon ? (
									<RatingIcon
										aria-hidden='true'
										size={iconSizes.sm}
									/>
								) : null}
								{formatRelativeDate(lastRepAt, today)}
							</span>
						}
					/>
					<TooltipContent>{lastRepTooltip}</TooltipContent>
				</Tooltip>
				{stability !== null ? (
					<StrengthSignal
						stability={stability}
						xstyle={[styles.item, styles.strength]}
					/>
				) : null}
			</div>
		</div>
	)
}
