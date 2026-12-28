import { useHotkey } from '@tanstack/react-hotkeys'
import { useState } from 'react'

import { appHotkeys } from '~/modules/shortcuts/appHotkeys'

import { useHideMode } from '../hide-mode/useHideMode'
import type { Card } from '../types/rep.types'

/**
 * Whether the open card's answer shows, and the key that shows it in hide mode.
 * `onToggle` is undefined when there is nothing to hide.
 */
export function useAnswerVisibility(card: Card) {
	const { hideMode } = useHideMode()
	const isEmpty = card.answer === ''
	// Resets on another card or hide mode change. An empty answer starts shown:
	// a new card needs one written, and it stays shown as it is typed.
	const key = `${card._id}:${hideMode}`
	const [state, setState] = useState({ key, isShown: isEmpty })
	if (state.key !== key) setState({ key, isShown: isEmpty })

	const isShown = hideMode === 'off' || isEmpty || state.isShown
	const onToggle =
		hideMode === 'on' && !isEmpty
			? () => setState({ key, isShown: !isShown })
			: undefined

	useHotkey(appHotkeys.reveal, () => onToggle?.(), { enabled: !isShown })

	return { isShown, onToggle }
}
