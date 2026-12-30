import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { queryOptions, useSuspenseQueries } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'

import { useToday } from '~/hooks/useToday'
import {
	sectionQueries,
	useCreateSection,
	useMoveSections,
} from '~/modules/collections/api/sectionQueries'
import {
	cardQueries,
	useCreateCard,
	useDiscardCard,
	useMoveCards,
} from '~/modules/reps/api/cardQueries'
import { buttonSizes, spacing } from '~/styles/tokens.stylex'

import { CardGroup, type EditingCard } from './CardGroup'
import { CollectionHotkeys } from './CollectionHotkeys'
import {
	type MoveDirection,
	planCardMove,
	planSectionMove,
	selectionOrder,
} from './collectionOrder'
import { type SelectMode, selectModeFor } from './collectionSelection'
import { groupCardsBySection } from './groupCardsBySection'
import { SectionActions } from './SectionActions'
import { SectionTitle } from './SectionTitle'
import { SelectionActionBar } from './SelectionActionBar'
import { selectionContents } from './selectionContents'
import { useCollectionSelection } from './useCollectionSelection'
import { useLinkedCard } from './useLinkedCard'

const styles = stylex.create({
	groups: {
		gap: spacing.s48,
		display: 'flex',
		flexDirection: 'column',
	},
	// Room to scroll the last row clear of the action bar floating over the
	// bottom of the page.
	clearsActionBar: {
		paddingBlockEnd: `calc(${buttonSizes.small} + ${spacing.s64})`,
	},
})

type CollectionCardsProps = {
	collectionId: Id<'collections'>
}

/** A collection's unsectioned cards, then each of its sections in turn. */
export function CollectionCards({ collectionId }: CollectionCardsProps) {
	const [{ data: sections }, { data: cards }] = useSuspenseQueries({
		queries: [
			queryOptions(sectionQueries.listByCollection(collectionId)),
			queryOptions(cardQueries.listByCollection(collectionId)),
		],
	})
	const grouped = useMemo(
		() => groupCardsBySection(sections, cards),
		[sections, cards],
	)
	const { selected, select, selectAll, clear, selectAdjacent } =
		useCollectionSelection(grouped)
	const selectedSectionIds = useMemo(
		() =>
			new Set(
				selected?.items.flatMap(item =>
					item.kind === 'section' ? [item.id] : [],
				),
			),
		[selected],
	)
	const selectedCardIds = useMemo(
		() =>
			new Set(
				selected?.items.flatMap(item =>
					item.kind === 'card' ? [item.id] : [],
				),
			),
		[selected],
	)
	// In page order, so batch actions keep the items' order.
	const contents = useMemo(
		() => selectionContents(grouped, selectedSectionIds, selectedCardIds),
		[grouped, selectedSectionIds, selectedCardIds],
	)

	// The section whose title is a field. A new section starts out renaming so
	// it can be named right away.
	const [renamingSectionId, setRenamingSectionId] =
		useState<Id<'sections'> | null>(null)
	const [editingCard, setEditingCard] = useState<EditingCard | null>(null)
	const createSection = useCreateSection()
	const createCard = useCreateCard()
	const discardCard = useDiscardCard()
	const moveSections = useMoveSections()
	const moveCard = useMoveCards()
	const today = useToday()

	// A card is either selected or being edited. Were it both, its highlight
	// would flash as a click elsewhere ends the edit and then clears it.
	const editCard = useCallback(
		(editing: EditingCard) => {
			clear()
			setEditingCard(editing)
		},
		[clear],
	)
	const endCardEdit = (isBlank: boolean) => {
		setEditingCard(null)
		if (!editingCard?.isNew || !isBlank) return

		const discard = () => discardCard.mutate(editingCard.id)
		// A press that ends editing finishes first, so that what it is on doesn't
		// move from under the pointer. The press decides what is selected.
		if (document.querySelector(':active')) {
			document.addEventListener('mouseup', discard, { once: true })
			return
		}
		discard()

		// Stays in the group, so the keys keep adding there. Above a card is
		// another of its group, or else its section.
		const order = selectionOrder(grouped)
		const above =
			order[order.findIndex(({ id }) => id === editingCard.id) - 1]
		if (above) select(above)
		else clear()
	}

	const handleCreateCard = useCallback(
		(sectionId?: Id<'sections'>) => {
			createCard.mutate(
				{ collectionId, sectionId },
				{
					onSuccess: cardId =>
						editCard({
							id: cardId,
							field: 'prompt',
							isNew: true,
						}),
				},
			)
		},
		[createCard, collectionId, editCard],
	)

	// A new section goes right below the group whose menu added it. The
	// unsectioned cards come first, so their menu adds the first section.
	const handleCreateSection = useCallback(
		(afterId: Id<'sections'> | null) => {
			createSection.mutate(
				{ collectionId, afterId },
				{
					onSuccess: sectionId => {
						select({ kind: 'section', id: sectionId })
						setRenamingSectionId(sectionId)
					},
				},
			)
		},
		[createSection, collectionId, select],
	)

	// The keys add to the group the selection starts in, like that group's Add
	// menu: a selected section, or the section that holds a selected card.
	// With nothing selected they add to the unsectioned cards.
	const handleCreateFromKey = (kind: 'card' | 'section') => {
		const anchor = selected?.anchor
		const sectionId =
			anchor?.kind === 'section'
				? anchor.id
				: cards.find(card => card._id === anchor?.id)?.sectionId

		if (kind === 'card') handleCreateCard(sectionId)
		else handleCreateSection(sectionId ?? null)
	}

	// Sections reorder among sections and cards among cards, so a selection
	// of both has nowhere to move.
	const handleMove = useCallback(
		(direction: MoveDirection) => {
			if (selectedCardIds.size === 0) {
				const plan = planSectionMove(
					grouped,
					selectedSectionIds,
					direction,
				)
				if (plan) moveSections.mutate(plan)
			} else if (selectedSectionIds.size === 0) {
				const plan = planCardMove(grouped, selectedCardIds, direction)
				if (plan) moveCard.mutate(plan)
			}
		},
		[grouped, selectedSectionIds, selectedCardIds, moveCard, moveSections],
	)

	// Only a single card or section is edited at a time.
	const handleOpen = useCallback(() => {
		const [item, ...rest] = selected?.items ?? []
		if (!item || rest.length > 0) return

		if (item.kind === 'card') {
			editCard({ id: item.id, field: 'prompt' })
		} else {
			setRenamingSectionId(item.id)
		}
	}, [editCard, selected])

	const selectCard = useCallback(
		(cardId: Id<'cards'>, mode: SelectMode) =>
			select({ kind: 'card', id: cardId }, mode),
		[select],
	)
	// Checked against the page's cards, since one deleted elsewhere while it is
	// edited never reports that editing ended.
	const isEditingCard = cards.some(card => card._id === editingCard?.id)
	useLinkedCard(cardId => selectCard(cardId, 'only'))
	const isAdding = createCard.isPending || createSection.isPending

	return (
		<div
			{...stylex.props(
				styles.groups,
				// Kept while editing, so the page doesn't shift.
				(selected !== null || isEditingCard) && styles.clearsActionBar,
			)}
		>
			<CollectionHotkeys
				hasSelection={selected !== null}
				hasItems={
					grouped.unsectioned.length > 0 ||
					grouped.sections.length > 0
				}
				onSelectAdjacent={selectAdjacent}
				onSelectAll={selectAll}
				onMove={handleMove}
				onOpen={handleOpen}
				onClear={clear}
				canCreate={!isAdding}
				onCreate={handleCreateFromKey}
			/>
			<CardGroup
				cards={grouped.unsectioned}
				today={today}
				addLabel='Add to cards'
				isAdding={isAdding}
				onAddCard={() => handleCreateCard()}
				onAddSection={() => handleCreateSection(null)}
				selectedCardIds={selectedCardIds}
				onSelectCard={selectCard}
				editingCard={editingCard}
				onEditCard={editCard}
				onEditCardEnd={endCardEdit}
			/>
			{grouped.sections.map(({ section, cards: sectionCards }) => (
				<CardGroup
					key={section._id}
					cards={sectionCards}
					today={today}
					title={
						<SectionTitle
							section={section}
							isSelected={selectedSectionIds.has(section._id)}
							isRenaming={section._id === renamingSectionId}
							onSelect={event =>
								select(
									{ kind: 'section', id: section._id },
									selectModeFor(event),
								)
							}
							onRename={() => setRenamingSectionId(section._id)}
							onRenameEnd={() => setRenamingSectionId(null)}
						/>
					}
					actions={<SectionActions section={section} />}
					addLabel={`Add to ${section.title || 'untitled section'}`}
					isAdding={isAdding}
					onAddCard={() => handleCreateCard(section._id)}
					onAddSection={() => handleCreateSection(section._id)}
					selectedCardIds={selectedCardIds}
					onSelectCard={selectCard}
					editingCard={editingCard}
					onEditCard={editCard}
					onEditCardEnd={endCardEdit}
				/>
			))}
			{selected !== null ? (
				<SelectionActionBar
					collectionId={collectionId}
					contents={contents}
				/>
			) : null}
		</div>
	)
}
