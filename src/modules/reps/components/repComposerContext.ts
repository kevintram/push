import type { Id } from '@convex/_generated/dataModel'
import { createContext, useContext } from 'react'

import type { DateString } from '~/types/date'

import type { Rating } from '../types/rep.types'

export type RepDraft = {
	guess: string
	/** Required to submit. */
	rating: Rating | null
	/** Set to today on the first rating unless already picked. */
	date: DateString | null
}
export const emptyRepDraft: RepDraft = {
	guess: '',
	rating: null,
	date: null,
}
/** How much of the card's composer is showing. */
export type RepComposerDockState = 'closed' | 'open' | 'minimized'
export type RepComposerDock = {
	state: RepComposerDockState
	/**
	 * Shows the open composer as a dialog instead of docked. Survives
	 * minimizing, so restoring returns to the dialog, and resets on close.
	 */
	isExpanded: boolean
}
export const closedRepComposerDock: RepComposerDock = {
	state: 'closed',
	isExpanded: false,
}
/**
 * What a shortcut that opens the composer asks of it: focus its ratings, or
 * open its date picker.
 */
export type ComposerFocusRequest = 'rating' | 'date'
export type RepComposerState = {
	draft: RepDraft
	isPending: boolean
	isDirty: boolean
	/** Whether the draft is rated and nothing is in flight. */
	canSubmit: boolean
	dock: RepComposerDock
	setDockState: (value: RepComposerDockState) => void
	/**
	 * Opens the composer, restoring it if minimized, then focuses its ratings
	 * or opens its date picker.
	 */
	openComposer: (request: ComposerFocusRequest) => void
	/** Where to put focus once the composer is showing. */
	focusRequest: ComposerFocusRequest | null
	/** Called by the composer once it has handled `focusRequest`. */
	clearFocusRequest: () => void
	setExpanded: (value: boolean) => void
	setGuess: (value: string) => void
	setRating: (value: Rating) => void
	setDate: (value: DateString) => void
	resetDraft: () => void
	submit: () => void
}
export const RepComposerContext = createContext<RepComposerState | null>(null)
export function useRepComposerState() {
	const state = useContext(RepComposerContext)
	if (!state) throw new Error('RepComposer requires RepComposerProvider')
	return state
}
export type RepComposerProviderProps = {
	cardId: Id<'cards'>
	children: React.ReactNode
}
