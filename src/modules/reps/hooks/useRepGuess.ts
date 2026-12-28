import { useCallback } from 'react'

import { useAutoSave } from '~/hooks/useAutoSave'

import { useUpdateRep } from '../api/repQueries'
import type { Rep } from '../types/rep.types'

/**
 * Binds a rep's guess to an autosaving textarea.
 *
 * The autosave key covers the rep, so moving to another rep flushes the
 * pending save against the rep the text was typed into rather than the one now
 * on screen.
 */
export function useRepGuess({ _id: repId, guess }: Rep) {
	const updateRep = useUpdateRep()

	const onSave = useCallback(
		(nextGuess: string) => {
			if (nextGuess === guess) return

			// TODO(3): A rep deleted while an edit is queued reports a
			// failure the user did not cause. `useAutoSave` flushes pending
			// saves on unmount, so the save lands on a missing document and
			// `requireUserOwns` throws. Reachable when the delete happens in
			// another tab: nothing blurs the textarea first, so the debounce is
			// still pending when Convex pushes the removal and this page
			// unmounts. Needs a `cancel` on `useAutoSave` invoked before the
			// delete; matching on the thrown message would be brittle.
			updateRep.mutate({ repId, guess: nextGuess })
		},
		[guess, repId, updateRep],
	)

	return useAutoSave({
		initialValue: guess,
		key: repId,
		onSave,
	})
}
