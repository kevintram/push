import type { Id } from '@convex/_generated/dataModel'
import { useParams, useRouterState, useSearch } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

const from = '/collection/$collectionId'

/**
 * Runs `onSelect` with the card the page's address links to, then focuses it
 * and scrolls to it, each time a link to it is followed.
 */
export function useLinkedCard(onSelect: (cardId: Id<'cards'>) => void) {
	const { collectionId } = useParams({ from })
	const { card: cardId } = useSearch({ from })
	// Changes once a followed link has settled, which is after the router
	// restores the page's scroll position and would undo an earlier scroll.
	// Reloading the page's data leaves it alone.
	const visit = useRouterState({
		select: state => state.resolvedLocation?.state.__TSR_key,
	})

	// The callback changes with the selection, which must not run this again.
	const onSelectRef = useRef(onSelect)
	useEffect(() => {
		onSelectRef.current = onSelect
	})

	useEffect(() => {
		if (!cardId) return

		onSelectRef.current(cardId)
		const card = document.querySelector<HTMLElement>(
			`[data-card-id="${CSS.escape(cardId)}"]`,
		)
		// Taken from the dialog the link was in, which otherwise returns focus
		// to its trigger.
		card?.focus({ preventScroll: true })
		card?.scrollIntoView({ block: 'center' })
	}, [cardId, collectionId, visit])
}
