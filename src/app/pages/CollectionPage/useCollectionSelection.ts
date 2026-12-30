import type { Id } from '@convex/_generated/dataModel'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { type SelectableItem, selectionOrder } from './collectionOrder'
import {
	extendSelection,
	pruneSelection,
	selectAll as selectAllItems,
	type Selection,
	type SelectMode,
	selectOnly,
	selectRange,
	stepSelection,
	toggleItem,
} from './collectionSelection'
import type { GroupedCards } from './groupCardsBySection'

/** Matches the focus target of any selectable card or section. */
export const SELECTABLE_SELECTOR = '[data-card-id], [data-section-id]'

// Rows, controls, the selection's action bar, and anything layered above the
// page keep the selection.
const INTERACTIVE_SELECTOR =
	'[data-collection-row], a, button, input, textarea, [role="toolbar"], [role="menu"], [role="dialog"]'

/** The card or section whose row the pointer is over, if any. */
function hoveredItem(): SelectableItem | null {
	const target = document.querySelector<HTMLElement>(
		`[data-collection-row]:hover :is(${SELECTABLE_SELECTOR})`,
	)
	const { cardId, sectionId } = target?.dataset ?? {}
	if (cardId) return { kind: 'card', id: cardId as Id<'cards'> }
	if (sectionId) return { kind: 'section', id: sectionId as Id<'sections'> }
	return null
}

/**
 * Takes focus off any control outside the cards and sections, such as the
 * sidebar link that opened the page. Keys that make a selection call this so
 * focus follows it, which the focus effect would otherwise leave alone.
 */
function releaseFocus() {
	const active = document.activeElement
	if (active instanceof HTMLElement && !active.closest(SELECTABLE_SELECTOR)) {
		active.blur()
	}
}

function selectorFor(item: SelectableItem) {
	return item.kind === 'card'
		? `[data-card-id="${item.id}"]`
		: `[data-section-id="${item.id}"]`
}

/**
 * The collection page's selection. It follows its items through moves and
 * drops each one once it is gone, such as after a delete.
 */
export function useCollectionSelection(grouped: GroupedCards) {
	const [selection, setSelection] = useState<Selection | null>(null)
	const order = useMemo(() => selectionOrder(grouped), [grouped])
	// Memoized so the effects below don't rerun on every render while an item
	// is gone and the state still names it.
	const selected = useMemo(
		() => pruneSelection(selection, order),
		[selection, order],
	)

	const select = useCallback(
		(item: SelectableItem, mode: SelectMode = 'only') => {
			switch (mode) {
				case 'only':
					return setSelection(selectOnly(item))
				case 'range':
					return setSelection(selectRange(selected, order, item))
				case 'toggle':
					return setSelection(toggleItem(selected, item))
			}
		},
		[order, selected],
	)

	/**
	 * Steps to the next item, or with `extend` grows the range to it. With
	 * nothing selected, selects the hovered item, or else the first item going
	 * down or the last going up.
	 */
	const selectAdjacent = useCallback(
		(step: -1 | 1, extend: boolean) => {
			releaseFocus()

			if (!selected) {
				const start =
					hoveredItem() ?? (step === 1 ? order[0] : order.at(-1))
				if (start) setSelection(selectOnly(start))
				return
			}
			setSelection(
				extend
					? extendSelection(selected, order, step)
					: stepSelection(selected, order, step),
			)
		},
		[order, selected],
	)

	const selectAll = useCallback(() => {
		releaseFocus()
		setSelection(selectAllItems(order))
	}, [order])

	const clear = useCallback(() => {
		setSelection(null)

		// The focus ring goes with the selection.
		const active = document.activeElement
		if (
			active instanceof HTMLElement &&
			active.closest(SELECTABLE_SELECTOR)
		) {
			active.blur()
		}
	}, [])

	// A click anywhere on the page outside the cards, sections, and controls
	// clears the selection, like clicking empty space in a file list.
	useEffect(() => {
		if (!selected) return

		const handleClick = (event: MouseEvent) => {
			// Selecting a field's text can end outside its row, which clicks
			// whatever holds both ends. A real click there takes its focus.
			if (
				document.activeElement?.closest(
					'[data-collection-row] textarea',
				)
			)
				return

			if (
				event.target instanceof Element &&
				!event.target.closest(INTERACTIVE_SELECTOR)
			) {
				clear()
			}
		}
		document.addEventListener('click', handleClick)
		return () => document.removeEventListener('click', handleClick)
	}, [selected, clear])

	// Focus follows the selection, so it scrolls into view and is announced.
	// That includes after a move re-renders the item in its new place. Focus in
	// a field, menu, or dialog is left alone.
	useEffect(() => {
		if (!selected) return

		const active = document.activeElement
		if (
			active &&
			active !== document.body &&
			!active.closest(SELECTABLE_SELECTOR)
		) {
			return
		}

		const target = document.querySelector<HTMLElement>(
			selectorFor(selected.cursor),
		)
		if (target && target !== active) target.focus()
	}, [selected, order])

	return { selected, select, selectAll, clear, selectAdjacent }
}
