import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useSuspenseQuery } from '@tanstack/react-query'

import { useToday } from '~/hooks/useToday'
import { scrollFade } from '~/styles/scrollFade'
import { fontSizes, fontWeights, layout, spacing } from '~/styles/tokens.stylex'

import { cardQueries } from '../../api/cardQueries'
import { useAnswerVisibility } from '../../hooks/useAnswerVisibility'
import { deriveCardSrsState } from '../../utils/cardSrs'
import { AnswerToggle } from '../AnswerToggle'
import { CardFields } from '../CardFields'
import { CardMetadata } from '../CardMetadata'

const styles = stylex.create({
	layout: {
		gap: spacing.s16,
		overflow: 'hidden',
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		minHeight: 0,
		minWidth: 0,
		width: '100%',
	},
	main: {
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		justifyContent: 'center',
		minHeight: 0,
		minWidth: 0,
		overflowY: 'auto',
	},
	content: {
		gap: spacing.s24,
		display: 'flex',
		flexDirection: 'column',
		flexShrink: 1,
		marginBlockStart: spacing.s24,
		maxWidth: layout.contentColumnMaxWidth,
		minWidth: 0,
		width: '100%',
	},
	primary: {
		fontSize: fontSizes.xl,
		fontWeight: fontWeights.bold,
	},
	answer: { fontSize: fontSizes.md },
	footer: {
		gap: spacing.s12,
		alignItems: 'center',
		display: 'flex',
		justifyContent: 'space-between',
	},
})

type CardOverviewProps = {
	cardId: Id<'cards'>
}

export function CardOverview({ cardId }: CardOverviewProps) {
	// TODO(2): Review surfaces already have the full live card, but this ID-only
	// API opens another detail subscription for every card visited. Accept supplied
	// card data and shorten card-detail query GC so large queues do not retain
	// redundant Convex subscriptions.
	const { data: card } = useSuspenseQuery(cardQueries.detail(cardId))
	const today = useToday()
	const answer = useAnswerVisibility(card)
	const srsState = deriveCardSrsState(card, today)

	return (
		<div {...stylex.props(styles.layout)}>
			<div {...stylex.props(styles.main, scrollFade.y)}>
				<div {...stylex.props(styles.content)}>
					<CardFields
						card={card}
						isAnswerShown={answer.isShown}
						answerXstyle={styles.answer}
						promptXstyle={styles.primary}
					/>
					<div {...stylex.props(styles.footer)}>
						<CardMetadata {...srsState} today={today} />
						<AnswerToggle {...answer} />
					</div>
				</div>
			</div>
		</div>
	)
}
