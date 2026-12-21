import type { Id } from '@convex/_generated/dataModel'
import { createContext, useContext } from 'react'

import type { DateString } from '~/types/date'

import type { Rating } from '../types/rep.types'

export type RepDraft = {
	description: string
	notes: string
	/** Required to submit. */
	rating: Rating | null
	/** Set to today on the first rating unless already picked. */
	date: DateString | null
}
export const emptyRepDraft: RepDraft = {
	description: '',
	notes: '',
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
	setDescription: (value: string) => void
	setNotes: (value: string) => void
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
/** Lets a parent carry the composer's state from one card to the next. */
export type RepComposerDockProps = {
	/** Where the dock starts. Defaults to closed. */
	defaultDock?: RepComposerDock
	/**
	 * Called when the user moves the dock. Creating a rep closes the dock
	 * without calling this, since that isn't a choice to hide it.
	 */
	onDockChange?: (value: RepComposerDock) => void
	/** A draft to start from, open, in place of an empty one. */
	restoredDraft?: RepDraft
	/**
	 * Called with the draft of a rep undone after this composer unmounted,
	 * so a parent can bring the card and its draft back.
	 */
	onRepUndone?: (draft: RepDraft) => void
}
export type RepComposerProviderProps = RepComposerDockProps & {
	cardId: Id<'cards'>
	children: React.ReactNode
}
