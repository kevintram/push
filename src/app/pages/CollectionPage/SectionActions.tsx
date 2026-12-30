import type { Section } from '@convex/validators/sections'
import { Ellipsis } from 'lucide-react'
import { useState } from 'react'

import { DeleteConfirmationDialog } from '~/components/DeleteConfirmationDialog'
import {
	Button,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '~/components/ui'
import { toastName } from '~/components/ui/Toast'
import { useDeleteCollectionItems } from '~/modules/collections/api/collectionItemQueries'
import { useConvertSectionsToCollections } from '~/modules/collections/api/sectionQueries'
import { MoveCollectionItemsDialog } from '~/modules/collections/components/MoveCollectionItemsDialog'
import { iconSizes } from '~/styles/tokens.stylex'

type SectionActionsProps = {
	section: Section
}

/** The "more" menu in a section's header. */
export function SectionActions({ section }: SectionActionsProps) {
	const convertSection = useConvertSectionsToCollections()
	const deleteSection = useDeleteCollectionItems()
	const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false)
	const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)

	const confirmDelete = () => {
		deleteSection.mutate(
			{
				sectionIds: [section._id],
				cardIds: [],
				name: toastName(section.title, 'Untitled section'),
			},
			// Leave the dialog open on failure so the toast has context.
			{ onSuccess: () => setIsDeleteDialogOpen(false) },
		)
	}

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							aria-label='Section actions'
							iconOnly
							shape='round'
							size='tiny'
							variant='ghost'
						/>
					}
				>
					<Ellipsis aria-hidden='true' size={iconSizes.sm} />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					<DropdownMenuItem onClick={() => setIsMoveDialogOpen(true)}>
						Move
					</DropdownMenuItem>
					<DropdownMenuItem
						disabled={convertSection.isPending}
						onClick={() =>
							convertSection.mutate({ sections: [section] })
						}
					>
						Convert to subcollection
					</DropdownMenuItem>
					<DropdownMenuItem
						onClick={() => setIsDeleteDialogOpen(true)}
					>
						Delete
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			{isMoveDialogOpen ? (
				<MoveCollectionItemsDialog
					onOpenChange={setIsMoveDialogOpen}
					collectionId={section.collectionId}
					sections={[section]}
					cards={[]}
					name='section'
				/>
			) : null}

			<DeleteConfirmationDialog
				description={
					<>
						This section and all its cards will be{' '}
						<strong>permanently</strong> deleted.
					</>
				}
				isPending={deleteSection.isPending}
				onConfirm={confirmDelete}
				onOpenChange={setIsDeleteDialogOpen}
				open={isDeleteDialogOpen}
				title={`Delete “${section.title.trim() || 'Untitled section'}”?`}
			/>
		</>
	)
}
