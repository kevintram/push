import type { ComponentProps } from 'react'

import { Dialog } from '~/components/ui'

import { useRepActions } from '../hooks/useRepActions'
import { useRepGuess } from '../hooks/useRepGuess'
import type { Rep } from '../types/rep.types'
import { RepDialog } from './RepDialog'

export type OpenRepEditorProps = Pick<
	ComponentProps<typeof RepDialog>,
	'finalFocus' | 'onNewer' | 'onOlder'
> & {
	rep: Rep
	isOpen: boolean
	onClose: () => void
}

/** `RepEditor` once it has a rep, wired to that rep's autosave and actions. */
export function OpenRepEditor({
	rep,
	isOpen,
	onClose,
	...dialogProps
}: OpenRepEditorProps) {
	const { confirmDelete, isDeleting, setDate, setRating } = useRepActions(rep)
	const guessField = useRepGuess(rep)
	const close = () => {
		guessField.flush()
		onClose()
	}

	return (
		<Dialog
			open={isOpen}
			onOpenChange={open => {
				if (!open) close()
			}}
		>
			<RepDialog
				{...dialogProps}
				guessField={guessField}
				isOpen={isOpen}
				onClose={close}
				isDeleting={isDeleting}
				onDelete={confirmDelete}
				onSetDate={setDate}
				onSetRating={setRating}
				rep={rep}
			/>
		</Dialog>
	)
}
