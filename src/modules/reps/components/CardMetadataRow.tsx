import * as stylex from '@stylexjs/stylex'
import { type ReactNode, useRef } from 'react'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { buttonSizes, fontSizes, spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

import type { Card, CardSrsState } from '../types/rep.types'
import { CardDueDate } from './CardDueDate'
import { CardMenu } from './CardMenu'
import { CardStatusToggles } from './CardStatusToggles'
import { RepsPopover } from './RepsPopover'
import { StrengthSignal } from './StrengthSignal'

const styles = stylex.create({
	row: {
		alignItems: 'center',
		columnGap: spacing.s12,
		display: 'flex',

		color: colorsSemantic.textSecondary,
		fontSize: fontSizes.sm,
		fontVariantNumeric: 'tabular-nums',
		whiteSpace: 'nowrap',
	},
	spread: { justifyContent: 'space-between' },
	// Drops the button to its own line when a long row leaves no room. As tall as
	// that button, so the row keeps its height without one.
	withEnd: {
		flexWrap: 'wrap',
		minBlockSize: buttonSizes.tiny,
	},
	stats: {
		alignItems: 'center',
		columnGap: spacing.s8,
		display: 'flex',
	},
	end: {
		display: 'flex',
		marginInlineStart: 'auto',
	},
	controls: {
		alignItems: 'center',
		columnGap: spacing.s4,
		display: 'flex',
	},
	// Smaller than the menu's usual trigger, so the row stays one line tall.
	menuTrigger: {
		blockSize: buttonSizes.micro,
		inlineSize: buttonSizes.micro,
	},
})

type CardMetadataRowProps = {
	card: Card
	srs: CardSrsState
	today: DateString
	/** Also binds the menu's keys while it is closed, for the open card. */
	hasHotkeys?: boolean
	/** `spread` pushes everything but the due date to the end of the row. */
	layout?: 'start' | 'spread'
	/** A button at the end of a `start` row, or `null` to keep its place. */
	end?: ReactNode
}

/** A card's due date, strength, rep count, and actions on one line. */
export function CardMetadataRow({
	card,
	srs,
	today,
	hasHotkeys,
	layout = 'start',
	end,
}: CardMetadataRowProps) {
	const rowRef = useRef<HTMLDivElement>(null)
	const isNew = srs.lastRepAt === null
	const isRetired = card.retiredAt !== undefined

	return (
		<div
			ref={rowRef}
			{...stylex.props(
				styles.row,
				layout === 'spread' && styles.spread,
				end !== undefined && styles.withEnd,
			)}
		>
			{isNew && !isRetired ? (
				<span>New</span>
			) : (
				<CardDueDate
					date={srs.nextDueAt}
					today={today}
					retired={isRetired}
				/>
			)}
			<div {...stylex.props(styles.stats)}>
				{srs.stability !== null ? (
					<StrengthSignal stability={srs.stability} />
				) : null}
				<RepsPopover
					card={card}
					today={today}
					anchor={rowRef}
					align={layout === 'spread' ? 'end' : 'start'}
				/>
				<div {...stylex.props(styles.controls)}>
					<CardStatusToggles card={card} size='micro' />
					<CardMenu
						card={card}
						hasHotkeys={hasHotkeys}
						triggerXstyle={styles.menuTrigger}
					/>
				</div>
			</div>
			{end ? <div {...stylex.props(styles.end)}>{end}</div> : null}
		</div>
	)
}
