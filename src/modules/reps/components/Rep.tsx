import { useState } from 'react'

import { DeleteConfirmationDialog } from '~/components/DeleteConfirmationDialog'
import { Dialog } from '~/components/ui'

import { useRepActions } from '../hooks/useRepActions'
import { useRepGuess } from '../hooks/useRepGuess'
import type { Rep as RepModel } from '../types/rep.types'
import { RepDialogContent } from './RepDialogContent'
import { RepRow } from './RepRow'

type RepProps = {
	rep: RepModel
}

export function Rep({ rep }: RepProps) {
	const [isOpen, setIsOpen] = useState(false)

	const {
		confirmDelete,
		isDeleteDialogOpen,
		isDeleting,
		setDate,
		setIsDeleteDialogOpen,
		setRating,
	} = useRepActions(rep)

	const guessField = useRepGuess(rep)
	const handleOpenChange = (open: boolean) => {
		if (!open) guessField.flush()
		setIsOpen(open)
	}

	return (
		<>
			<Dialog open={isOpen} onOpenChange={handleOpenChange}>
				<RepRow
					onDelete={() => setIsDeleteDialogOpen(true)}
					onOpen={() => setIsOpen(true)}
					onSetRating={setRating}
					rep={rep}
				/>

				<RepDialogContent
					guessField={guessField}
					isOpen={isOpen}
					onClose={() => handleOpenChange(false)}
					onDelete={() => setIsDeleteDialogOpen(true)}
					onSetDate={setDate}
					onSetRating={setRating}
					rep={rep}
				/>
			</Dialog>

			<DeleteConfirmationDialog
				description={
					<>
						This rep will be <strong>permanently</strong> deleted.
					</>
				}
				isPending={isDeleting}
				onConfirm={confirmDelete}
				onOpenChange={setIsDeleteDialogOpen}
				open={isDeleteDialogOpen}
				title='Delete rep?'
			/>
		</>
	)
}
