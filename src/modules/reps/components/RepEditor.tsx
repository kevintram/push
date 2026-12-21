import type { Id } from '@convex/_generated/dataModel'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { repQueries } from '../api/repQueries'
import type { Rep } from '../types/rep.types'
import { OpenRepEditor, type OpenRepEditorProps } from './OpenRepEditor'

type RepEditorProps = Pick<OpenRepEditorProps, 'finalFocus'> & {
	cardId: Id<'cards'>
	/** The open rep, or `null` while the dialog is closed. */
	repId: Id<'reps'> | null
	/** Called with the rep stepped to, or `null` to close. */
	onRepIdChange: (repId: Id<'reps'> | null) => void
}

/**
 * The dialog for a card's reps. Render one per list, not per row, and outside
 * anything that unmounts when the dialog opens. A rep deleted elsewhere closes
 * it.
 */
export function RepEditor({
	cardId,
	repId,
	onRepIdChange,
	finalFocus,
}: RepEditorProps) {
	const { data: reps } = useQuery({
		...repQueries.listByCard(cardId),
		enabled: repId !== null,
	})
	// Newest first, so the newer rep is the one before.
	const index = reps?.findIndex(({ _id }) => _id === repId) ?? -1
	const rep = reps?.[index]
	const step = (to: Rep | undefined) => to && (() => onRepIdChange(to._id))

	const isDeleted = repId !== null && reps !== undefined && !rep
	useEffect(() => {
		if (isDeleted) onRepIdChange(null)
	}, [isDeleted, onRepIdChange])

	// Keeps the last rep on screen while the dialog animates out.
	const [shownRep, setShownRep] = useState<Rep>()
	if (rep && rep !== shownRep) setShownRep(rep)
	const current = rep ?? shownRep
	if (!current) return null

	return (
		<OpenRepEditor
			finalFocus={finalFocus}
			isOpen={rep !== undefined}
			onClose={() => onRepIdChange(null)}
			onNewer={step(reps?.[index - 1])}
			onOlder={rep && step(reps?.[index + 1])}
			rep={current}
		/>
	)
}
