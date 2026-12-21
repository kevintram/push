import type { Id } from '@convex/_generated/dataModel'
import { useCallback } from 'react'

import { useAutoSave } from '~/hooks/useAutoSave'

import { useUpdateRep } from '../api/repQueries'

/** The rep fields that are edited as free text. */
type EditableRepField = 'description' | 'notes'

type UseRepFieldOptions = {
	field: EditableRepField
	repId: Id<'reps'>
	/** The value currently persisted for this field. */
	value: string
}

/**
 * Binds one free-text field of a rep to an autosaving textarea.
 *
 * The autosave key covers both the rep and the field, so moving to
 * another rep flushes the pending save against the rep the text was
 * typed into rather than the one now on screen.
 */
export function useRepField({ field, repId, value }: UseRepFieldOptions) {
	const updateRep = useUpdateRep()

	const onSave = useCallback(
		(nextValue: string) => {
			if (nextValue === value) return

			// Named so the patch keeps the mutation's optional-field types
			// instead of widening to a string index signature.
			const patch: Partial<Record<EditableRepField, string>> = {
				[field]: nextValue,
			}

			// TODO(3): A rep deleted while an edit is queued reports a
			// failure the user did not cause. `useAutoSave` flushes pending
			// saves on unmount, so the save lands on a missing document and
			// `requireUserOwns` throws. Reachable when the delete happens in
			// another tab: nothing blurs the textarea first, so the debounce is
			// still pending when Convex pushes the removal and this page
			// unmounts. Needs a `cancel` on `useAutoSave` invoked before the
			// delete; matching on the thrown message would be brittle.
			updateRep.mutate({ repId, ...patch })
		},
		[field, repId, updateRep, value],
	)

	return useAutoSave({
		initialValue: value,
		key: `${repId}:${field}`,
		onSave,
	})
}
