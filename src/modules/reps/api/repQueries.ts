import { api } from '@convex/_generated/api'
import type { Id } from '@convex/_generated/dataModel'
import type { RepCreate } from '@convex/validators/reps'
import { convexQuery, useConvexMutation } from '@convex-dev/react-query'
import { useMutation } from '@tanstack/react-query'
import { createElement } from 'react'

import {
	toastDeleted,
	toastError,
	toastName,
	toastTitle,
	toastUndo,
} from '~/components/ui/Toast'

import { ratings } from '../components/repRatings'
import { RepToastDescription } from '../components/RepToastDescription'

export const repQueries = {
	listByCard: (cardId: Id<'cards'>) =>
		convexQuery(api.reps.listByCard, { cardId }),
	detail: (repId: Id<'reps'>) => convexQuery(api.reps.get, { repId }),
}

type UseCreateRepOptions = {
	/** Called with the rep once undoing it has deleted it. */
	onUndone?: (rep: RepCreate) => void
}

/** Creates a rep, offering to undo it, which restores the card's schedule. */
export function useCreateRep({ onUndone }: UseCreateRepOptions = {}) {
	const mutationFn = useConvexMutation(api.reps.create)
	const remove = useConvexMutation(api.reps.remove)
	return useMutation({
		mutationFn,
		onError: error => toastError('Failed to create rep', error),
		onSuccess: ({ rep, card }, created) => {
			const undo = async () => {
				await remove({ repId: rep._id })
				onUndone?.(created)
			}
			const { Icon, label } = ratings[created.rating]
			toastUndo({
				icon: Icon,
				title: toastTitle(label, ' on ', toastName(card.prompt)),
				description: createElement(RepToastDescription, {
					rep,
					card,
				}),
				undo,
			})
		},
	})
}

export function useUpdateRep() {
	const mutationFn = useConvexMutation(api.reps.update)
	return useMutation({
		mutationFn,
		onError: error => toastError('Failed to update rep', error),
	})
}

export function useDeleteRep() {
	const mutationFn = useConvexMutation(api.reps.remove)
	return useMutation({
		mutationFn,
		onError: error => toastError('Failed to delete rep', error),
		onSuccess: rep =>
			toastDeleted(
				rep.description.trim() ? toastName(rep.description) : 'rep',
			),
	})
}
