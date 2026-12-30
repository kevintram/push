import type { MouseEvent } from 'react'

/**
 * How far into the text of `event.currentTarget` the pointer is, or null when
 * it isn't over any text.
 */
export function textOffsetAtPoint(event: MouseEvent): number | null {
	const position = document.caretPositionFromPoint?.(
		event.clientX,
		event.clientY,
	)
	if (!position || !(position.offsetNode instanceof Text)) return null

	return event.currentTarget.contains(position.offsetNode)
		? position.offset
		: null
}
