import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import { Panel } from '~/components/Panel'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, spacing } from '~/styles/tokens.stylex'

import { repQueries } from '../../api/repQueries'
import { RepList } from '../RepList'

const styles = stylex.create({
	container: {
		flexShrink: 0,
	},
	// Spaced and padded like a stacked rep row, so the link reads as the
	// list's next item. Flex sizes the footer to the link's line instead of
	// the panel's larger body text.
	footer: {
		paddingBlock: spacing.s4,
		display: 'flex',
		justifyContent: 'center',
	},
	link: {
		textDecoration: 'none',
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
			':active': colorsSemantic.textInteractiveActive,
		},
	},
	linkButton: {
		padding: 0,
		borderWidth: 0,
		backgroundColor: 'transparent',
		cursor: 'pointer',
		fontFamily: 'inherit',
		fontSize: 'inherit',
		fontWeight: 'inherit',
	},
	seeAll: {
		fontSize: fontSizes.sm,
	},
})

const REP_LIMIT = 3

type CardRepsPanelProps = {
	cardId: Id<'cards'>
	/**
	 * Shows all reps without leaving the current view. When omitted, the
	 * title and "See all" link to the card's reps route.
	 */
	onSeeAll?: () => void
}

export function CardRepsPanel({ cardId, onSeeAll }: CardRepsPanelProps) {
	const { data: reps } = useSuspenseQuery(repQueries.listByCard(cardId))
	// The query sorts newest first.
	const recentReps = reps.slice(0, REP_LIMIT)
	const hasMore = reps.length > recentReps.length

	// The rep queue shows a card without routing, so it passes `onSeeAll`
	// to switch tabs in place instead of leaving the queue.
	const renderRepsLink = (label: string, xstyle?: stylex.StyleXStyles) =>
		onSeeAll ? (
			<button
				type='button'
				onClick={onSeeAll}
				{...stylex.props(styles.link, styles.linkButton, xstyle)}
			>
				{label}
			</button>
		) : (
			<Link
				to='/cards/$cardId/reps'
				params={{ cardId }}
				{...stylex.props(styles.link, xstyle)}
			>
				{label}
			</Link>
		)

	return (
		<Panel
			title='Reps'
			renderTitle={renderRepsLink}
			xstyle={styles.container}
		>
			<RepList cardId={cardId} reps={recentReps} />
			{hasMore && (
				<div {...stylex.props(styles.footer)}>
					{renderRepsLink('See all', styles.seeAll)}
				</div>
			)}
		</Panel>
	)
}
