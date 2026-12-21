import * as stylex from '@stylexjs/stylex'

import { spacing } from '~/styles/tokens.stylex'

import type { Card } from '../types/rep.types'
import { CardMenu } from './CardMenu'
import { CardStatusToggles } from './CardStatusToggles'

const styles = stylex.create({
	container: {
		gap: spacing.s4,
		alignItems: 'center',
		display: 'flex',
		flexShrink: 0,
	},
})

type CardActionsProps = {
	card: Card
	/**
	 * Also binds keys while the menu is closed, for the open card's page.
	 * List rows bind keys only inside their open menu.
	 */
	hasHotkeys?: boolean
}

/** A card's toolbar: its status toggles and its menu. */
export function CardActions({ card, hasHotkeys = false }: CardActionsProps) {
	return (
		<div {...stylex.props(styles.container)}>
			<CardStatusToggles card={card} />
			<CardMenu card={card} hasHotkeys={hasHotkeys} />
		</div>
	)
}
