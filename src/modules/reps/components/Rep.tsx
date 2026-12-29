import { useRepActions } from '../hooks/useRepActions'
import type { Rep as RepModel } from '../types/rep.types'
import { DeleteRepDialog } from './DeleteRepDialog'
import { RepRow } from './RepRow'

type RepProps = {
	rep: RepModel
	onOpen: () => void
}

/** A rep in the card page's table, with its actions. */
export function Rep({ rep, onOpen }: RepProps) {
	const { setRating, ...deletion } = useRepActions(rep)

	return (
		<>
			<RepRow
				onDelete={() => deletion.setIsDeleteDialogOpen(true)}
				onOpen={onOpen}
				onSetRating={setRating}
				rep={rep}
			/>
			<DeleteRepDialog {...deletion} />
		</>
	)
}
