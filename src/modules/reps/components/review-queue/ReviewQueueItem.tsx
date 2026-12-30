import * as stylex from '@stylexjs/stylex'

import { FadeText } from '~/components/ui'
import { CardMetadataRow } from '~/modules/reps/components/CardMetadataRow'
import type { Card } from '~/modules/reps/types/rep.types'
import { deriveCardSrsState } from '~/modules/reps/utils/cardSrs'
import { isCardClick } from '~/modules/reps/utils/isCardClick'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { buttonSizes, fontSizes, radii, spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

const styles = stylex.create({
	item: {
		paddingBlock: spacing.s6,
		paddingInline: spacing.s8,

		borderRadius: radii.s12,
		display: 'flex',
		flexDirection: 'column',
		// Contains the title's stretched target.
		position: 'relative',
		rowGap: spacing.s2,

		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			':hover': colorsSemantic.surfaceTransparentHover,
		},
	},
	current: { backgroundColor: colorsSemantic.surfaceTertiary },
	title: {
		padding: 0,

		borderWidth: 0,
		backgroundColor: colorsSemantic.surfaceTransparent,
		color: colorsSemantic.textPrimary,
		cursor: 'pointer',
		display: 'flex',
		fontFamily: 'inherit',
		fontSize: fontSizes.md,
		minInlineSize: 0,
		// Scrolls the whole item into view on focus, not just its title.
		scrollMarginBlockEnd: `calc(${buttonSizes.micro} + ${spacing.s8})`,
		scrollMarginBlockStart: spacing.s6,
		textAlign: 'start',

		// Stretched over the item, so the whole item is the target.
		'::after': {
			inset: 0,
			content: '""',
			position: 'absolute',

			borderRadius: radii.s12,
		},
	},
	// Above the stretched target, for its tooltips and buttons.
	raised: {
		position: 'relative',
		zIndex: 1,
	},
})

type ReviewQueueItemProps = {
	card: Card
	/** Whether the card is the one under review. */
	isCurrent: boolean
	today: DateString
	onSelect: () => void
}

/** A card in the review queue's sidebar. */
export function ReviewQueueItem({
	card,
	isCurrent,
	today,
	onSelect,
}: ReviewQueueItemProps) {
	const title = card.prompt.trim() || 'Untitled'

	return (
		<li {...stylex.props(styles.item, isCurrent && styles.current)}>
			<button
				aria-current={isCurrent || undefined}
				aria-label={`Select ${title}`}
				onClick={onSelect}
				type='button'
				{...stylex.props(styles.title, focusRing.stretched)}
			>
				<FadeText
					tooltipAlign='start'
					tooltipSide='bottom'
					xstyle={styles.raised}
				>
					{title}
				</FadeText>
			</button>
			<div
				// The buttons inside answer for themselves.
				onClick={event => {
					if (isCardClick(event)) onSelect()
				}}
				{...stylex.props(styles.raised)}
			>
				<CardMetadataRow
					card={card}
					layout='spread'
					srs={deriveCardSrsState(card, today)}
					today={today}
				/>
			</div>
		</li>
	)
}
