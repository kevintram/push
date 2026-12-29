import type { Id } from '@convex/_generated/dataModel'
import { useQuery } from '@tanstack/react-query'
import { type ComponentProps, useEffect, useState } from 'react'

import { Dialog } from '~/components/ui'

import { repQueries } from '../api/repQueries'
import { useRepActions } from '../hooks/useRepActions'
import { useRepGuess } from '../hooks/useRepGuess'
import type { Rep } from '../types/rep.types'
import { DeleteRepDialog } from './DeleteRepDialog'
import { RepDialogContent } from './RepDialogContent'

type OpenRepDialogProps = Pick<
	ComponentProps<typeof RepDialogContent>,
	'finalFocus' | 'onNewer' | 'onOlder'
> & {
	rep: Rep
	isOpen: boolean
	onClose: () => void
}

type RepDialogProps = Pick<OpenRepDialogProps, 'finalFocus'> & {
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
export function RepDialog({
	cardId,
	repId,
	onRepIdChange,
	finalFocus,
}: RepDialogProps) {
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
		<OpenRepDialog
			finalFocus={finalFocus}
			isOpen={rep !== undefined}
			onClose={() => onRepIdChange(null)}
			onNewer={step(reps?.[index - 1])}
			onOlder={rep && step(reps?.[index + 1])}
			rep={current}
		/>
	)
}

/** The dialog once it has a rep, wired to that rep's autosave and actions. */
function OpenRepDialog({
	rep,
	isOpen,
	onClose,
	...dialogProps
}: OpenRepDialogProps) {
	const { setDate, setRating, ...deletion } = useRepActions(rep)
	const guessField = useRepGuess(rep)
	const close = () => {
		guessField.flush()
		onClose()
	}

	return (
		<>
			<Dialog
				open={isOpen}
				onOpenChange={open => {
					if (!open) close()
				}}
			>
				<RepDialogContent
					{...dialogProps}
					guessField={guessField}
					isOpen={isOpen}
					onClose={close}
					onDelete={() => deletion.setIsDeleteDialogOpen(true)}
					onSetDate={setDate}
					onSetRating={setRating}
					rep={rep}
				/>
			</Dialog>
			<DeleteRepDialog {...deletion} />
		</>
	)
}
