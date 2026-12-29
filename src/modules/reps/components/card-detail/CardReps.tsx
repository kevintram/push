import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useSuspenseQuery } from '@tanstack/react-query'

import { scrollFade } from '~/styles/scrollFade'
import { layout, spacing } from '~/styles/tokens.stylex'

import { repQueries } from '../../api/repQueries'
import { RepList } from '../RepList'

const styles = stylex.create({
	container: {
		overflow: 'auto',
		blockSize: '100%',
		display: 'flex',
		justifyContent: 'center',
		minWidth: 0,
		width: '100%',
	},
	content: {
		gap: spacing.s24,
		marginInline: spacing.s16,
		display: 'flex',
		flexDirection: 'column',
		flexShrink: 1,
		marginBlockStart: spacing.s24,
		maxWidth: layout.contentColumnMaxWidth,
		minWidth: 0,
		width: '100%',
	},
})

type CardRepsProps = {
	cardId: Id<'cards'>
}

export function CardReps({ cardId }: CardRepsProps) {
	const { data: reps } = useSuspenseQuery(repQueries.listByCard(cardId))

	return (
		<div {...stylex.props(styles.container, scrollFade.y)}>
			<div {...stylex.props(styles.content)}>
				<RepList cardId={cardId} reps={reps} />
			</div>
		</div>
	)
}
