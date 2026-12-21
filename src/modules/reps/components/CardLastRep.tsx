import * as stylex from '@stylexjs/stylex'
import { Sparkles } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui'
import { a11y } from '~/styles/a11y'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { iconSizes, spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'
import { formatRelativeDate } from '~/utils/date'

import type { Rating } from '../types/rep.types'
import { getLastRepDetails } from './repRatings'

const styles = stylex.create({
	item: {
		alignItems: 'center',
		columnGap: spacing.xs,
		display: 'inline-flex',
		whiteSpace: 'nowrap',

		color: colorsSemantic.textSecondary,
	},
	today: { color: colorsSemantic.textToday },
	empty: { color: colorsSemantic.textTertiary },
})

type CardLastRepProps = {
	lastRepAt: DateString | null
	lastRating: Rating | null
	today: DateString
	/**
	 * A new card's details line reads "New" in place of its dates. The table
	 * keeps the column with a dash, like an empty due date.
	 */
	variant: 'column' | 'details'
}

/** When a card was last reviewed and how, or that it is new. */
export function CardLastRep({
	lastRepAt,
	lastRating,
	today,
	variant,
}: CardLastRepProps) {
	if (lastRepAt === null) {
		return variant === 'column' ? (
			<span {...stylex.props(styles.empty)}>
				<span aria-hidden='true'>—</span>
				<span {...stylex.props(a11y.visuallyHidden)}>Never</span>
			</span>
		) : (
			<Tooltip>
				<TooltipTrigger
					render={<span {...stylex.props(styles.item)} />}
				>
					<Sparkles aria-hidden='true' size={iconSizes.sm} />
					New
				</TooltipTrigger>
				<TooltipContent>No reps yet</TooltipContent>
			</Tooltip>
		)
	}

	const { Icon, ariaLabel, tooltip } = getLastRepDetails(
		lastRepAt,
		lastRating,
	)

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<span
						aria-label={ariaLabel}
						{...stylex.props(
							styles.item,
							lastRepAt === today && styles.today,
						)}
					/>
				}
			>
				{Icon ? <Icon aria-hidden='true' size={iconSizes.sm} /> : null}
				{formatRelativeDate(lastRepAt, today)}
			</TooltipTrigger>
			<TooltipContent>{tooltip}</TooltipContent>
		</Tooltip>
	)
}
