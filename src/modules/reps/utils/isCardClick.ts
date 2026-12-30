import type { MouseEvent } from 'react'

/**
 * Whether a click on a card's metadata row is meant for the card, rather than
 * for one of the row's buttons or a popup they opened.
 */
export function isCardClick(event: MouseEvent) {
	const row = event.currentTarget
	const clicked = event.target as Element

	// React also sends the row clicks from its popups, which render outside it.
	const isInRow = row.contains(clicked)
	const isOnButton = clicked.closest('button') !== null

	return isInRow && !isOnButton
}
