import type { Id } from '@convex/_generated/dataModel'
import { useQuery } from '@tanstack/react-query'
import { type ComponentProps, useState } from 'react'

import { Dialog } from '~/components/ui'

import { repQueries } from '../api/repQueries'
import { useRepActions } from '../hooks/useRepActions'
import { useRepGuess } from '../hooks/useRepGuess'
import type { Rep } from '../types/rep.types'
import { DeleteRepDialog } from './DeleteRepDialog'
import { RepDialogContent } from './RepDialogContent'

type OpenRepDialogProps = {
	rep: Rep
	isOpen: boolean
	onClose: () => void
	/** What takes focus on close. Defaults to what had it on open. */
	finalFocus?: ComponentProps<typeof RepDialogContent>['finalFocus']
}

type RepDialogProps = Pick<OpenRepDialogProps, 'finalFocus' | 'onClose'> & {
	cardId: Id<'cards'>
	/** The open rep, or `null` while the dialog is closed. */
	repId: Id<'reps'> | null
}

/**
 * The dialog for a card's reps. Render one per list, not per row, and outside
 * anything that unmounts when the dialog opens. A rep deleted elsewhere closes
 * it.
 */
export function RepDialog({ cardId, repId, ...props }: RepDialogProps) {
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

	return <OpenRepDialog {...props} rep={current} isOpen={rep !== undefined} />
}

/** The dialog once it has a rep, wired to that rep's autosave and actions. */
function OpenRepDialog({
	rep,
	isOpen,
	onClose,
	finalFocus,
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
					finalFocus={finalFocus}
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
