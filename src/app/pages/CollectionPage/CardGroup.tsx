import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'

import { CollectionCard } from '~/modules/reps/components/CollectionCard'
// StyleX's dev server only resolves shared constants through the `~` alias.
import { tableMarker } from '~/modules/reps/components/table.stylex'
import type { EditableCardField } from '~/modules/reps/hooks/useCardField'
import type { Card } from '~/modules/reps/types/rep.types'
import { deriveCardSrsState } from '~/modules/reps/utils/cardSrs'
import type { DateString } from '~/types/date'

import { AddToCollectionMenu } from './AddToCollectionMenu'
import { CardGroupHeader } from './CardGroupHeader'
import { type SelectMode, selectModeFor } from './collectionSelection'

const styles = stylex.create({
	// Cards lay themselves out against this width.
	group: { containerType: 'inline-size' },
	list: {
		margin: 0,
		padding: 0,
		listStyle: 'none',
	},
})

/** The card whose text is being edited, and the field it starts in. */
export type EditingCard = {
	id: Id<'cards'>
	field: EditableCardField
	/** Just added, so it goes away if it is left blank. */
	isNew?: boolean
}

type CardGroupProps = {
	cards: ReadonlyArray<Card>
	today: DateString
	/** The section's title. The unsectioned cards have none. */
	title?: ReactNode
	actions?: ReactNode
	/** Names the group's "Add" menu for assistive technology. */
	addLabel: string
	isAdding: boolean
	onAddCard: () => void
	onAddSection: () => void
	selectedCardIds: ReadonlySet<Id<'cards'>>
	onSelectCard: (cardId: Id<'cards'>, mode: SelectMode) => void
	editingCard: EditingCard | null
	onEditCard: (card: EditingCard) => void
	onEditCardEnd: (isBlank: boolean) => void
}

/** One group of cards on the collection page, followed by its "Add" menu. */
export function CardGroup({
	cards,
	today,
	title,
	actions,
	addLabel,
	isAdding,
	onAddCard,
	onAddSection,
	selectedCardIds,
	onSelectCard,
	editingCard,
	onEditCard,
	onEditCardEnd,
}: CardGroupProps) {
	return (
		<div {...stylex.props(styles.group, tableMarker)}>
			{title ? <CardGroupHeader title={title} actions={actions} /> : null}
			<ul {...stylex.props(styles.list)}>
				{cards.map(card => (
					<CollectionCard
						key={card._id}
						card={card}
						srs={deriveCardSrsState(card, today)}
						today={today}
						active={selectedCardIds.has(card._id)}
						onSelect={event =>
							onSelectCard(card._id, selectModeFor(event))
						}
						editingFrom={
							editingCard?.id === card._id
								? editingCard.field
								: null
						}
						onEdit={field => onEditCard({ id: card._id, field })}
						onEditEnd={onEditCardEnd}
					/>
				))}
			</ul>
			<AddToCollectionMenu
				label={addLabel}
				disabled={isAdding}
				onAddCard={onAddCard}
				onAddSection={onAddSection}
			/>
		</div>
	)
}
