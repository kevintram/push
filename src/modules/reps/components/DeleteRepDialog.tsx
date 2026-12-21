import { DeleteConfirmationDialog } from '~/components/DeleteConfirmationDialog'

import type { useRepActions } from '../hooks/useRepActions'

type DeleteRepDialogProps = Pick<
	ReturnType<typeof useRepActions>,
	| 'confirmDelete'
	| 'isDeleteDialogOpen'
	| 'isDeleting'
	| 'setIsDeleteDialogOpen'
>

/** Asks before deleting a rep. */
export function DeleteRepDialog({
	confirmDelete,
	isDeleteDialogOpen,
	isDeleting,
	setIsDeleteDialogOpen,
}: DeleteRepDialogProps) {
	return (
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
	)
}
