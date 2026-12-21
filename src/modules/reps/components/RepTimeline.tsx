import * as stylex from '@stylexjs/stylex'

import { scrollFade } from '~/styles/scrollFade'
import { scrollFadeVars } from '~/styles/scrollFade.stylex'
import { spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'
import { calendarDaysBetween } from '~/utils/date'

import type { Rep } from '../types/rep.types'
import { RepTimelineItem } from './RepTimelineItem'

const styles = stylex.create({
	// Rating, date, guess mark, then strength in what's left. Every row shares
	// these columns, so a long date moves the whole list and not one row.
	list: {
		margin: 0,
		padding: 0,
		listStyle: 'none',
		alignContent: 'start',
		columnGap: spacing.s10,
		display: 'grid',
		gridTemplateColumns: 'auto minmax(48px, auto) 16px 1fr',

		maxBlockSize: '240px',
		scrollPaddingBlockEnd: scrollFadeVars.size,
		scrollPaddingBlockStart: scrollFadeVars.size,
		overflowY: 'auto',
	},
})

type RepTimelineProps = {
	/** Newest first. */
	reps: ReadonlyArray<Rep>
	today: DateString
	xstyle?: stylex.StyleXStyles
}

/** A card's reps along a rail, with the days between them. */
export function RepTimeline({ reps, today, xstyle }: RepTimelineProps) {
	return (
		<ul {...stylex.props(styles.list, scrollFade.y, xstyle)}>
			{reps.map((rep, index) => {
				const newer = reps[index - 1]
				return (
					<RepTimelineItem
						key={rep._id}
						rep={rep}
						today={today}
						isNewest={index === 0}
						isOldest={index === reps.length - 1}
						daysToNext={calendarDaysBetween(
							// Reps store the client's local `DateString`.
							rep.date as DateString,
							newer ? (newer.date as DateString) : today,
						)}
					/>
				)
			})}
		</ul>
	)
}
