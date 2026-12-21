import { useState } from 'react'

import { DeleteConfirmationDialog } from '~/components/DeleteConfirmationDialog'
import { Dialog } from '~/components/ui'

import { useRepActions } from '../hooks/useRepActions'
import { useRepField } from '../hooks/useRepField'
import type { Rep as RepModel } from '../types/rep.types'
import { RepDialog } from './RepDialog'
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

	const descriptionField = useRepField({
		field: 'description',
		repId: rep._id,
		value: rep.description,
	})
	const notesField = useRepField({
		field: 'notes',
		repId: rep._id,
		value: rep.notes,
	})
	const handleOpenChange = (open: boolean) => {
		if (!open) {
			descriptionField.flush()
			notesField.flush()
		}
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

				<RepDialog
					descriptionField={descriptionField}
					isOpen={isOpen}
					notesField={notesField}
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
				title={
					rep.description.trim()
						? `Delete “${rep.description.trim()}”?`
						: 'Delete rep?'
				}
			/>
		</>
	)
}
