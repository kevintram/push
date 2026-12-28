import type { Id } from '@convex/_generated/dataModel'
import { useSyncExternalStore } from 'react'

type CardId = Id<'cards'>
type Point = { x: number; y: number }

// How far the pointer must move after a navigation key to count again. A nudge
// to the desk moves it a pixel or so.
const WAKE_DISTANCE = 3
const NAVIGATION_KEYS = new Set([
	'ArrowUp',
	'ArrowDown',
	'ArrowLeft',
	'ArrowRight',
	'Escape',
	'Tab',
])

// Outside React, so pointing at another card renders two cards, not the list.
const listeners = new Set<() => void>()
let currentCardId: CardId | null = null
let pointer: Point | null = null
// Where the pointer was when the keyboard took over, once known.
let restingAt: Point | null = null
let isKeyboard = false

function setCurrentCard(cardId: CardId | null) {
	if (cardId === currentCardId) return
	currentCardId = cardId
	for (const listener of listeners) listener()
}

function cardAt(target: EventTarget | null): CardId | null {
	if (!(target instanceof Element)) return null
	const link = target
		.closest('[data-collection-row]')
		?.querySelector<HTMLElement>('[data-card-id]')
	return (link?.dataset.cardId as CardId | undefined) ?? null
}

function handlePointerMove(event: PointerEvent) {
	if (event.pointerType === 'touch') return
	pointer = { x: event.clientX, y: event.clientY }

	if (isKeyboard) {
		restingAt ??= pointer
		const distance = Math.hypot(
			pointer.x - restingAt.x,
			pointer.y - restingAt.y,
		)
		if (distance < WAKE_DISTANCE) return
		isKeyboard = false
	}
	setCurrentCard(cardAt(event.target))
}

function handlePointerDown(event: PointerEvent) {
	isKeyboard = false
	setCurrentCard(event.pointerType === 'touch' ? null : cardAt(event.target))
}

function handlePointerLeave() {
	if (!isKeyboard) setCurrentCard(null)
}

// Scrolling slides another card under a still pointer.
function handleScroll() {
	if (isKeyboard || !pointer) return
	setCurrentCard(cardAt(document.elementFromPoint(pointer.x, pointer.y)))
}

function handleKeyDown(event: KeyboardEvent) {
	const isSelectAll =
		(event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a'
	if (!isSelectAll && !NAVIGATION_KEYS.has(event.key)) return

	isKeyboard = true
	restingAt = pointer
	setCurrentCard(null)
}

function handleFocusIn(event: FocusEvent) {
	if (isKeyboard) setCurrentCard(cardAt(event.target))
}

function startTracking() {
	document.addEventListener('pointermove', handlePointerMove, true)
	document.addEventListener('pointerdown', handlePointerDown, true)
	document.documentElement.addEventListener(
		'pointerleave',
		handlePointerLeave,
	)
	document.addEventListener('scroll', handleScroll, true)
	document.addEventListener('keydown', handleKeyDown, true)
	document.addEventListener('focusin', handleFocusIn, true)
}

function stopTracking() {
	document.removeEventListener('pointermove', handlePointerMove, true)
	document.removeEventListener('pointerdown', handlePointerDown, true)
	document.documentElement.removeEventListener(
		'pointerleave',
		handlePointerLeave,
	)
	document.removeEventListener('scroll', handleScroll, true)
	document.removeEventListener('keydown', handleKeyDown, true)
	document.removeEventListener('focusin', handleFocusIn, true)
	currentCardId = null
	pointer = null
	restingAt = null
	isKeyboard = false
}

function subscribe(listener: () => void) {
	if (listeners.size === 0) startTracking()
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
		if (listeners.size === 0) stopTracking()
	}
}

/**
 * Whether this is the collection page's current card: the one the pointer is on
 * or the keyboard tabbed into, whichever came last. A navigation key sets the
 * pointer aside until it really moves, so one left resting on a card can't take
 * over.
 */
export function useIsCurrentCard(cardId: CardId) {
	return useSyncExternalStore(
		subscribe,
		() => currentCardId === cardId,
		() => false,
	)
}
