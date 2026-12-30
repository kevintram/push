import * as stylex from '@stylexjs/stylex'
import { X } from 'lucide-react'
import { useId } from 'react'

import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from '~/components/ui'
import type { Card } from '~/modules/reps/types/rep.types'
import { baseColors } from '~/styles/colors/colorsPrimitive.stylex'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { scrollFade } from '~/styles/scrollFade'
import { scrollFadeVars } from '~/styles/scrollFade.stylex'
import {
	breakpoints,
	fontSizes,
	fontWeights,
	iconSizes,
	radii,
	spacing,
} from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

import { ReviewQueueItem } from './ReviewQueueItem'
import { REVIEW_QUEUE_SIDEBAR_ID } from './ReviewQueueToolbar'

type ReviewQueueSidebarProps = {
	cards: ReadonlyArray<Card>
	currentCardId: Card['_id'] | null
	today: DateString
	onCardClick: (cardId: Card['_id']) => void
	onClose: () => void
}

const styles = stylex.create({
	panel: {
		borderColor: {
			default: colorsSemantic.borderSubtle,
			'@media (prefers-color-scheme: dark)': baseColors.transparent,
		},
		borderRadius: radii.s20,
		borderStyle: 'solid',
		borderWidth: 1,
		backgroundColor: colorsSemantic.surfacePrimary,
		blockSize: '100%',
		boxShadow: {
			default: 'none',
			[breakpoints.desktop]: `0 0 4px ${colorsSemantic.shadowSubtle}`,
		},
		display: 'flex',
		flexDirection: 'column',
		// Fills the slot ReviewQueueWorkspace sizes and resizes.
		flexGrow: 1,
		minBlockSize: 0,
		minInlineSize: 0,
	},
	header: {
		gap: spacing.s4,
		paddingBlock: spacing.s8,
		paddingInline: spacing.s12,
		alignItems: 'stretch',
		display: 'flex',
		flexDirection: 'column',
		flexShrink: 0,
	},
	titleRow: {
		gap: spacing.s8,
		alignItems: 'center',
		display: 'flex',
		justifyContent: 'space-between',
	},
	titleText: {
		fontSize: fontSizes.xl,
		fontWeight: fontWeights.semibold,
	},
	closeButton: {
		flexShrink: 0,
		marginInlineEnd: `calc(${spacing.s4} * -1)`,
	},
	// Lets the rows' highlight run past the title, their text in line with it.
	list: {
		paddingInline: spacing.s6,
		flexBasis: 0,
		flexGrow: 1,
		minBlockSize: 0,
		paddingBlockEnd: spacing.s6,
		paddingBlockStart: spacing.s4,
		// Keeps the focused row clear of the edge fades.
		scrollPaddingBlockEnd: scrollFadeVars.size,
		scrollPaddingBlockStart: scrollFadeVars.size,
		overflowY: 'auto',
	},
	items: {
		margin: 0,
		padding: 0,
		listStyle: 'none',
		display: 'flex',
		flexDirection: 'column',
		rowGap: spacing.s2,
	},
})

export function ReviewQueueSidebar({
	cards,
	currentCardId,
	today,
	onCardClick,
	onClose,
}: ReviewQueueSidebarProps) {
	const headingId = useId()

	return (
		<aside
			id={REVIEW_QUEUE_SIDEBAR_ID}
			aria-labelledby={headingId}
			{...stylex.props(styles.panel)}
		>
			<div {...stylex.props(styles.header)}>
				<div {...stylex.props(styles.titleRow)}>
					<h2 id={headingId} {...stylex.props(styles.titleText)}>
						Queue
					</h2>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									aria-label='Close queue'
									iconOnly
									xstyle={styles.closeButton}
									shape='round'
									size='medium'
									variant='ghost'
									onClick={onClose}
								>
									<X aria-hidden='true' size={iconSizes.sm} />
								</Button>
							}
						/>
						<TooltipContent>Close queue</TooltipContent>
					</Tooltip>
				</div>
			</div>
			<div {...stylex.props(styles.list, scrollFade.y)}>
				<ul {...stylex.props(styles.items)}>
					{cards.map(card => (
						<ReviewQueueItem
							key={card._id}
							card={card}
							isCurrent={card._id === currentCardId}
							onSelect={() => onCardClick(card._id)}
							today={today}
						/>
					))}
				</ul>
			</div>
		</aside>
	)
}
