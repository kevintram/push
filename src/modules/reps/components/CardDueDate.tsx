import * as stylex from '@stylexjs/stylex'

import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import type { DateString } from '~/types/date'
import {
	formatAbsoluteDate,
	formatRelativeDate,
	getDueDateTone,
} from '~/utils/date'

const styles = stylex.create({
	date: {
		whiteSpace: 'nowrap',

		color: colorsSemantic.textSecondary,
	},
	muted: {
		color: colorsSemantic.textTertiary,
	},
	today: { color: colorsSemantic.textToday },
	overdue: { color: colorsSemantic.textDanger },
})

type CardDueDateProps = {
	date: DateString | null
	today: DateString
	/** A retired card is never due, so it says so in place of a date. */
	retired?: boolean
}

/** When a card is next due, toned when due today or overdue. */
export function CardDueDate({
	date,
	today,
	retired = false,
}: CardDueDateProps) {
	if (retired) {
		return <span {...stylex.props(styles.date, styles.muted)}>Retired</span>
	}

	if (date === null) {
		return <span {...stylex.props(styles.date, styles.muted)}>—</span>
	}

	const tone = getDueDateTone(date, today)
	const relativeDate = formatRelativeDate(date, today)

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<span
						{...stylex.props(
							styles.date,
							tone === 'today' && styles.today,
							tone === 'overdue' && styles.overdue,
						)}
					/>
				}
			>
				{relativeDate.charAt(0).toUpperCase() + relativeDate.slice(1)}
			</TooltipTrigger>
			<TooltipContent>Due {formatAbsoluteDate(date)}</TooltipContent>
		</Tooltip>
	)
}
