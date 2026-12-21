import { useCallback, useState } from 'react'

import type { DateString } from '~/types/date'

import { useDeleteRep, useUpdateRep } from '../api/repQueries'
import type { Rating, Rep } from '../types/rep.types'

type UseRepActionsReturn = {
	isDeleteDialogOpen: boolean
	isDeleting: boolean
	/** Re-rates the rep, keeping its completion day. */
	setRating: (rating: Rating) => void
	/** Moves the rep to another completion day. */
	setDate: (value: DateString) => void
	setIsDeleteDialogOpen: (open: boolean) => void
	confirmDelete: () => void
}

/**
 * The mutations behind a rep's action menu. Shared so any future list of
 * reps and the rep's own controls cannot drift apart on what those
 * actions do.
 */
export function useRepActions(rep: Rep): UseRepActionsReturn {
	const updateRep = useUpdateRep()
	const deleteRep = useDeleteRep()

	const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)

	const setRating = useCallback(
		(rating: Rating) => {
			updateRep.mutate({ rating, repId: rep._id })
		},
		[rep._id, updateRep],
	)

	const setDate = useCallback(
		(value: DateString) => {
			updateRep.mutate({ date: value, repId: rep._id })
		},
		[rep._id, updateRep],
	)

	const confirmDelete = useCallback(() => {
		deleteRep.mutate(
			{ repId: rep._id },
			{
				// Leave the dialog open on failure so the toast has context.
				onSuccess: () => setIsDeleteDialogOpen(false),
			},
		)
	}, [deleteRep, rep._id])

	return {
		confirmDelete,
		isDeleteDialogOpen,
		isDeleting: deleteRep.isPending,
		setDate,
		setIsDeleteDialogOpen,
		setRating,
	}
}
