import { useEffect, useMemo, useRef, useState } from 'react'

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
	type RepDraft,
} from './repComposerContext'

const openRepComposerDock: RepComposerDock = {
	state: 'open',
	isExpanded: false,
}

export function RepComposerProvider({
	cardId,
	children,
	defaultDock = closedRepComposerDock,
	onDockChange,
	restoredDraft,
	onRepUndone,
}: RepComposerProviderProps) {
	const [draft, setDraft] = useState(restoredDraft ?? emptyRepDraft)
	const [dock, setLocalDock] = useState(
		restoredDraft ? openRepComposerDock : defaultDock,
	)
	const [focusRequest, setFocusRequest] =
		useState<ComposerFocusRequest | null>(null)
	// An undo can land after this composer is gone, as when the rep queue
	// has moved on from the reviewed card.
	const isMounted = useRef(false)
	useEffect(() => {
		isMounted.current = true
		return () => {
			isMounted.current = false
		}
	}, [])
	const { isPending, mutate } = useCreateRep({
		onUndone: rep => {
			const undone: RepDraft = {
				description: rep.description ?? '',
				notes: rep.notes ?? '',
				rating: rep.rating,
				// The composer only ever submits a `DateString`.
				date: rep.date as DateString,
			}
			if (isMounted.current) {
				setDraft(undone)
				setLocalDock(openRepComposerDock)
			} else {
				onRepUndone?.(undone)
			}
		},
	})
	const isDirty =
		draft.description !== '' ||
		draft.notes !== '' ||
		draft.rating !== null ||
		draft.date !== null
	const canSubmit = draft.rating !== null && !isPending
	const state = useMemo<RepComposerState>(() => {
		const moveDock = (next: RepComposerDock) => {
			setLocalDock(next)
			onDockChange?.(next)
		}
		return {
			draft,
			isPending,
			isDirty,
			canSubmit,
			dock,
			setDockState: value =>
				moveDock(
					value === 'closed'
						? closedRepComposerDock
						: { ...dock, state: value },
				),
			openComposer: request => {
				moveDock({ ...dock, state: 'open' })
				setFocusRequest(request)
			},
			focusRequest,
			clearFocusRequest: () => setFocusRequest(null),
			setExpanded: value =>
				moveDock({ state: 'open', isExpanded: value }),
			setDescription: value =>
				setDraft(p => ({ ...p, description: value })),
			setNotes: value => setDraft(p => ({ ...p, notes: value })),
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
						description: draft.description,
						notes: draft.notes,
						rating: draft.rating,
						date: draft.date ?? todayIso(),
					},
					{
						onSuccess: () => {
							setDraft(emptyRepDraft)
							setLocalDock(closedRepComposerDock)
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
		onDockChange,
	])
	return (
		<RepComposerContext.Provider value={state}>
			{children}
		</RepComposerContext.Provider>
	)
}
