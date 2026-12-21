import { useHotkeys } from '@tanstack/react-hotkeys'

import { appHotkeys } from '~/modules/shortcuts/appHotkeys'

import { useRepComposerState } from '../repComposerContext'

/**
 * The card's keys for its rep composer, which open it if needed: `C`
 * focuses its ratings, where `0`–`4` pick one, and `S` opens its date picker.
 */
export function RepComposerHotkeys() {
	const { isPending, openComposer } = useRepComposerState()

	useHotkeys(
		[
			{
				hotkey: appHotkeys.newRep,
				callback: () => openComposer('rating'),
			},
			{
				hotkey: appHotkeys.openDatePicker,
				callback: () => openComposer('date'),
			},
		],
		{ enabled: !isPending },
	)

	return null
}
