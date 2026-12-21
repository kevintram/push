import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontWeights, spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'
import { formatRelativeDate } from '~/utils/date'

import type { Card, Rep } from '../types/rep.types'
import { RepStrength } from './RepStrength'

const styles = stylex.create({
	// Centers the strength bars on the text rather than its baseline.
	root: {
		alignItems: 'center',
		columnGap: spacing.s12,
		display: 'inline-flex',
		flexWrap: 'wrap',
	},
	// Bold values let the gap alone separate the due date from the strength.
	value: {
		color: colorsSemantic.textPrimary,
		fontWeight: fontWeights.semibold,
	},
})

type RepToastDescriptionProps = {
	rep: Rep
	/** The reviewed card, as scheduled by the rep. */
	card: Card
}

/** When a reviewed card is due next, and how the rep changed its strength. */
export function RepToastDescription({ rep, card }: RepToastDescriptionProps) {
	// The server only sends `DateString`s.
	const dueDate = (card.dueDate as DateString | undefined) ?? null
	// Mid-sentence, so "Tomorrow" reads "tomorrow"; dates keep their capitals.
	const due = formatRelativeDate(dueDate).replace(
		/^(Today|Tomorrow|Yesterday)$/,
		word => word.toLowerCase(),
	)
	return (
		<span {...stylex.props(styles.root)}>
			{/* One flex item, so the gap never splits the label from its date. */}
			<span>
				Due next <span {...stylex.props(styles.value)}>{due}</span>
			</span>
			<span {...stylex.props(styles.value)}>
				<RepStrength rep={rep} size='micro' />
			</span>
		</span>
	)
}
