import { useMemo, useState } from 'react'

import type { DateString } from '~/types/date'
import { todayIso } from '~/utils/date'

import { useCreateRep } from '../api/repQueries'
import {
	closedRepComposerDock,
	type ComposerFocusRequest,
	emptyRepDraft,
	RepComposerContext,
	type RepComposerDock,
	type RepComposerProviderProps,
	type RepComposerState,
} from './repComposerContext'

const openRepComposerDock: RepComposerDock = {
	state: 'open',
	isExpanded: false,
}

export function RepComposerProvider({
	cardId,
	children,
}: RepComposerProviderProps) {
	const [draft, setDraft] = useState(emptyRepDraft)
	const [dock, setDock] = useState(closedRepComposerDock)
	const [focusRequest, setFocusRequest] =
		useState<ComposerFocusRequest | null>(null)
	const { isPending, mutate } = useCreateRep({
		onUndone: rep => {
			setDraft({
				guess: rep.guess ?? '',
				rating: rep.rating,
				// The composer only ever submits a `DateString`.
				date: rep.date as DateString,
			})
			setDock(openRepComposerDock)
		},
	})
	const isDirty =
		draft.guess !== '' || draft.rating !== null || draft.date !== null
	const canSubmit = draft.rating !== null && !isPending
	const state = useMemo<RepComposerState>(() => {
		return {
			draft,
			isPending,
			isDirty,
			canSubmit,
			dock,
			setDockState: value =>
				setDock(
					value === 'closed'
						? closedRepComposerDock
						: { ...dock, state: value },
				),
			openComposer: request => {
				setDock({ ...dock, state: 'open' })
				setFocusRequest(request)
			},
			focusRequest,
			clearFocusRequest: () => setFocusRequest(null),
			setExpanded: value => setDock({ state: 'open', isExpanded: value }),
			setGuess: value => setDraft(p => ({ ...p, guess: value })),
			// A first rating completes the rep today unless a day was
			// already picked.
			setRating: value =>
				setDraft(p => ({
					...p,
					rating: value,
					date: p.date ?? todayIso(),
				})),
			setDate: value => setDraft(p => ({ ...p, date: value })),
			resetDraft: () => setDraft(emptyRepDraft),
			submit: () => {
				if (!canSubmit || draft.rating === null) return
				mutate(
					{
						cardId,
						guess: draft.guess,
						rating: draft.rating,
						date: draft.date ?? todayIso(),
					},
					{
						onSuccess: () => {
							setDraft(emptyRepDraft)
							setDock(closedRepComposerDock)
						},
					},
				)
			},
		}
	}, [
		canSubmit,
		cardId,
		dock,
		draft,
		focusRequest,
		isDirty,
		isPending,
		mutate,
	])
	return (
		<RepComposerContext.Provider value={state}>
			{children}
		</RepComposerContext.Provider>
	)
}
