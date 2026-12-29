import { useCallback, useSyncExternalStore } from 'react'

/** Below `breakpoints.tablet`. */
export const NARROW_VIEWPORT = '(width < 768px)'

/**
 * Whether a media query matches, kept current. For what CSS can't change with
 * the viewport, such as whether a popup is modal.
 */
export function useMediaQuery(query: string) {
	const subscribe = useCallback(
		(onChange: () => void) => {
			const list = window.matchMedia(query)
			list.addEventListener('change', onChange)
			return () => list.removeEventListener('change', onChange)
		},
		[query],
	)
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(query).matches,
	)
}
