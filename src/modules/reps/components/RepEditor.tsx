import type { Id } from '@convex/_generated/dataModel'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { repQueries } from '../api/repQueries'
import type { Rep } from '../types/rep.types'
import { OpenRepEditor, type OpenRepEditorProps } from './OpenRepEditor'

type RepEditorProps = Pick<OpenRepEditorProps, 'finalFocus' | 'onClose'> & {
	cardId: Id<'cards'>
	/** The open rep, or `null` while the dialog is closed. */
	repId: Id<'reps'> | null
}

/**
 * The dialog for a card's reps. Render one per list, not per row, and outside
 * anything that unmounts when the dialog opens. A rep deleted elsewhere closes
 * it.
 */
export function RepEditor({ cardId, repId, ...props }: RepEditorProps) {
	const { data: reps } = useQuery({
		...repQueries.listByCard(cardId),
		enabled: repId !== null,
	})
	const rep = repId === null ? undefined : reps?.find(r => r._id === repId)

	// Keeps the last rep on screen while the dialog animates out.
	const [shownRep, setShownRep] = useState<Rep>()
	if (rep && rep !== shownRep) setShownRep(rep)
	const current = rep ?? shownRep
	if (!current) return null

	return <OpenRepEditor {...props} rep={current} isOpen={rep !== undefined} />
}
