import * as stylex from '@stylexjs/stylex'
import { useRef } from 'react'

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
		columnGap: spacing.s16,
		display: 'flex',
		justifyContent: 'space-between',

		color: colorsSemantic.textSecondary,
		fontSize: fontSizes.sm,
		fontVariantNumeric: 'tabular-nums',
		whiteSpace: 'nowrap',
	},
	end: {
		alignItems: 'center',
		columnGap: spacing.s8,
		display: 'flex',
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
}

/** A card's due date, strength, rep count, and actions on one line. */
export function CardMetadataRow({ card, srs, today }: CardMetadataRowProps) {
	const rowRef = useRef<HTMLDivElement>(null)
	const isNew = srs.lastRepAt === null
	const isRetired = card.retiredAt !== undefined

	return (
		<div ref={rowRef} {...stylex.props(styles.row)}>
			{isNew && !isRetired ? (
				<span>New</span>
			) : (
				<CardDueDate
					date={srs.nextDueAt}
					today={today}
					variant='column'
					retired={isRetired}
				/>
			)}
			<div {...stylex.props(styles.end)}>
				{srs.stability !== null ? (
					<StrengthSignal stability={srs.stability} />
				) : null}
				<RepsPopover card={card} today={today} anchor={rowRef} />
				<div {...stylex.props(styles.controls)}>
					<CardStatusToggles card={card} size='micro' />
					<CardMenu card={card} triggerXstyle={styles.menuTrigger} />
				</div>
			</div>
		</div>
	)
}
