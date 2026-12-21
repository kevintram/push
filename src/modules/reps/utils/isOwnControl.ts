import type { MouseEvent } from 'react'

/**
 * Whether the event belongs to a button in the metadata, or to a menu or dialog
 * one opened. React bubbles a popup's events here although it renders elsewhere.
 */
export function isOwnControl({ currentTarget, target }: MouseEvent) {
	return (
		!(target instanceof Element) ||
		!currentTarget.contains(target) ||
		target.closest('button') !== null
	)
}
