import * as stylex from '@stylexjs/stylex'

import { scrollFade } from '~/styles/scrollFade'
import { scrollFadeVars } from '~/styles/scrollFade.stylex'
import { spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'
import { calendarDaysBetween } from '~/utils/date'

import type { Rep } from '../types/rep.types'
import { RepTimelineItem } from './RepTimelineItem'

// The list starts under the popover's title, so rows have to fade before they
// reach it.
const fadeTheme = stylex.createTheme(scrollFadeVars, { reveal: '24px' })

const styles = stylex.create({
	// Rating, date, guess mark, strength in what's left, the menu, then the rail.
	// Every row shares these columns, so a long date moves the whole list and not
	// one row.
	list: {
		margin: 0,
		listStyle: 'none',
		alignContent: 'start',
		columnGap: spacing.s10,
		display: 'grid',
		gridTemplateColumns: 'auto minmax(48px, auto) 16px 1fr auto auto',

		paddingInline: 0,
		paddingBlockEnd: 0,
		// Room above the first row for the line that leads to today, inside the
		// scroller so it scrolls away with that row.
		paddingBlockStart: spacing.s10,

		maxBlockSize: '250px',
		scrollPaddingBlockEnd: scrollFadeVars.size,
		scrollPaddingBlockStart: scrollFadeVars.size,
		overflowY: 'auto',
	},
})

type RepTimelineProps = {
	/** Newest first. */
	reps: ReadonlyArray<Rep>
	today: DateString
	onOpenRep: (repId: Rep['_id']) => void
	xstyle?: stylex.StyleXStyles
}

/** A card's reps, with the days between them along a rail on the right. */
export function RepTimeline({
	reps,
	today,
	onOpenRep,
	xstyle,
}: RepTimelineProps) {
	return (
		<ul {...stylex.props(fadeTheme, styles.list, scrollFade.y, xstyle)}>
			{reps.map((rep, index) => {
				const newer = reps[index - 1]
				return (
					<RepTimelineItem
						key={rep._id}
						rep={rep}
						today={today}
						onOpen={() => onOpenRep(rep._id)}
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
