import type { ComponentProps } from 'react'

import { Dialog } from '~/components/ui'

import { useRepActions } from '../hooks/useRepActions'
import { useRepGuess } from '../hooks/useRepGuess'
import type { Rep } from '../types/rep.types'
import { DeleteRepDialog } from './DeleteRepDialog'
import { RepDialog } from './RepDialog'

export type OpenRepEditorProps = {
	rep: Rep
	isOpen: boolean
	onClose: () => void
	/** What takes focus on close. Defaults to what had it on open. */
	finalFocus?: ComponentProps<typeof RepDialog>['finalFocus']
}

/** `RepEditor` once it has a rep, wired to that rep's autosave and actions. */
export function OpenRepEditor({
	rep,
	isOpen,
	onClose,
	finalFocus,
}: OpenRepEditorProps) {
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
				<RepDialog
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
