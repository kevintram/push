import type { Collection } from '@convex/validators/collections'
import * as stylex from '@stylexjs/stylex'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { Ellipsis } from 'lucide-react'
import { useCallback, useState } from 'react'

import {
	BreadcrumbItem,
	BreadcrumbPage,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
	Textarea,
} from '~/components/ui'
import { useAutoSave } from '~/hooks/useAutoSave'
import {
	collectionQueries,
	useUpdateCollection,
} from '~/modules/collections/api/collectionQueries'
import { CollectionPathBreadcrumbs } from '~/modules/collections/components/CollectionPathBreadcrumbs'
import { DeleteCollectionDialog } from '~/modules/collections/components/DeleteCollectionDialog'
import { MoveCollectionDialog } from '~/modules/collections/components/MoveCollectionDialog'
import { SubcollectionsPanel } from '~/modules/collections/components/subcollections/SubcollectionsPanel'
import { formatBreadcrumbLabel } from '~/modules/collections/utils/formatBreadcrumbLabel'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { scrollFade } from '~/styles/scrollFade'
import { scrollFadeVars } from '~/styles/scrollFade.stylex'
import {
	buttonSizes,
	fontSizes,
	fontWeights,
	iconSizes,
	layout,
	radii,
	spacing,
} from '~/styles/tokens.stylex'

import { CollectionCards } from './CollectionCards'

const styles = stylex.create({
	container: {
		overflow: 'hidden',
		blockSize: '100%',
		display: 'flex',
		flexDirection: 'column',
		minHeight: 0,
		width: '100%',
	},
	toolbar: {
		gap: spacing.s12,
		paddingBlock: layout.topBarInset,
		paddingInline: spacing.s16,
		alignItems: 'center',
		display: 'flex',
		flexShrink: 0,
		justifyContent: 'space-between',
	},
	breadcrumbs: {
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		minWidth: 0,
	},
	body: {
		gap: spacing.s16,
		overflow: 'hidden',
		paddingInline: spacing.s16,
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		paddingBlockEnd: spacing.s16,
		// Anchors the selected cards' action bar, which floats over the
		// scroll area rather than scrolling with it.
		position: 'relative',
		minHeight: 0,
		minWidth: 0,
	},
	scrollArea: {
		overflow: 'auto',
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		justifyContent: 'center',
		// Focus follows the selection and scrolls the focused item into view.
		// These keep it above the selection's action bar, which floats over the
		// bottom of this area whenever something is selected, and below the top
		// fade.
		scrollPaddingBlockEnd: `calc(${buttonSizes.small} + ${spacing.s64})`,
		scrollPaddingBlockStart: `calc(${scrollFadeVars.size} + ${spacing.s8})`,
		minHeight: 0,
		minWidth: 0,
	},
	content: {
		gap: spacing.s24,
		paddingInline: spacing.s16,
		display: 'flex',
		flexDirection: 'column',
		flexShrink: 1,
		marginBlockStart: spacing.s24,
		maxWidth: `calc(${layout.contentColumnMaxWidth} + (${spacing.s16} * 2))`,
		minWidth: 0,
		width: '100%',
	},
	collectionDetails: {
		gap: spacing.s4,
		display: 'flex',
		flexDirection: 'column',
	},
	titleRow: {
		position: 'relative',
	},
	// Shared by the field and its invisible copy, so both wrap identically.
	titleText: {
		fontSize: fontSizes['2xl'],
		fontWeight: fontWeights.semibold,
		lineHeight: buttonSizes.small,
		overflowWrap: 'break-word',
		whiteSpace: 'pre-wrap',
	},
	// As wide as the title, so its focus ring leaves out the "⋯". Browsers that
	// can't size a field to its text fill the row instead.
	titleField: {
		borderRadius: radii.s10,
		borderWidth: 0,
		overflow: 'hidden',
		blockSize: {
			default: `calc(100% + ${spacing.s8})`,
			'@supports (field-sizing: content)': 'auto',
		},
		inlineSize: {
			default: `calc(100% + ${spacing.s16})`,
			'@supports (field-sizing: content)': 'auto',
		},
		insetBlockStart: 0,
		insetInlineStart: 0,
		maxInlineSize: `calc(100% + ${spacing.s16})`,
		position: 'absolute',
	},
	// Holds the "⋯" right after the last word and gives the row its height,
	// including a line the "⋯" wraps to.
	titleCopy: {
		pointerEvents: 'none',
		position: 'relative',
	},
	titleCopyText: {
		visibility: 'hidden',
	},
	titleMenu: {
		alignItems: 'center',
		blockSize: buttonSizes.small,
		display: 'inline-flex',
		marginInlineStart: spacing.s12,
		pointerEvents: 'auto',
		verticalAlign: 'top',
	},
	menuTrigger: {
		padding: 0,
		borderRadius: radii.full,
		borderWidth: 0,
		alignItems: 'center',
		backgroundColor: {
			default: 'transparent',
			':is([data-popup-open])': colorsSemantic.surfaceTransparentHover,
			':hover': colorsSemantic.surfaceTransparentHover,
		},
		blockSize: buttonSizes.tiny,
		color: {
			default: colorsSemantic.textTertiary,
			':is([data-popup-open])': colorsSemantic.textPrimary,
			':hover': colorsSemantic.textPrimary,
		},
		cursor: 'pointer',
		display: 'flex',
		inlineSize: buttonSizes.tiny,
		justifyContent: 'center',
	},
	description: {
		color: colorsSemantic.textSecondary,
		fontSize: fontSizes.md,
	},
})

export function CollectionPage() {
	const { collectionId } = useParams({ from: '/collection/$collectionId' })
	const { data: collection } = useSuspenseQuery(
		collectionQueries.detail(collectionId, { expandPath: true }),
	)

	const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false)
	const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
	const updateCollection = useUpdateCollection()

	const saveTitle = useCallback(
		(title: string) => {
			if (title === collection.title) return

			updateCollection.mutate({ collectionId, title })
		},
		[collection, collectionId, updateCollection],
	)
	const saveDescription = useCallback(
		(description: string) => {
			if (description === collection.description) return

			updateCollection.mutate({ collectionId, description })
		},
		[collection, collectionId, updateCollection],
	)

	const title = useAutoSave({
		initialValue: collection.title,
		key: `${collectionId}:title`,
		onSave: saveTitle,
	})
	const description = useAutoSave({
		initialValue: collection.description,
		key: `${collectionId}:description`,
		onSave: saveDescription,
	})

	return (
		<div {...stylex.props(styles.container)}>
			<header {...stylex.props(styles.toolbar)}>
				<div {...stylex.props(styles.breadcrumbs)}>
					<CollectionPathBreadcrumbs
						collections={collection.path as Array<Collection>}
					>
						<BreadcrumbItem>
							<BreadcrumbPage>
								{formatBreadcrumbLabel(title.value)}
							</BreadcrumbPage>
						</BreadcrumbItem>
					</CollectionPathBreadcrumbs>
				</div>
			</header>

			{isMoveDialogOpen ? (
				<MoveCollectionDialog
					onOpenChange={setIsMoveDialogOpen}
					parentId={collection.parentId}
					collectionId={collection._id}
				/>
			) : null}

			<DeleteCollectionDialog
				collectionId={collectionId}
				onOpenChange={setIsDeleteDialogOpen}
				open={isDeleteDialogOpen}
				title={title.value}
			/>

			<div {...stylex.props(styles.body)}>
				<div {...stylex.props(styles.scrollArea, scrollFade.y)}>
					<div {...stylex.props(styles.content)}>
						<section {...stylex.props(styles.collectionDetails)}>
							<div {...stylex.props(styles.titleRow)}>
								<Textarea
									placeholder='Title'
									aria-label='Collection title'
									onCommit={title.flush}
									onChange={title.onChange}
									value={title.value}
									xstyle={[
										styles.titleText,
										styles.titleField,
									]}
								/>
								<div
									{...stylex.props(
										styles.titleText,
										styles.titleCopy,
									)}
								>
									<span
										aria-hidden='true'
										{...stylex.props(styles.titleCopyText)}
									>
										{title.value || 'Title'}
									</span>
									<span {...stylex.props(styles.titleMenu)}>
										<DropdownMenu>
											<DropdownMenuTrigger
												aria-label='Collection actions'
												{...stylex.props(
													styles.menuTrigger,
													focusRing.inside,
												)}
											>
												<Ellipsis
													aria-hidden='true'
													size={iconSizes.sm}
													strokeWidth={2}
												/>
											</DropdownMenuTrigger>
											<DropdownMenuContent align='start'>
												<DropdownMenuItem
													onClick={() =>
														setIsMoveDialogOpen(
															true,
														)
													}
												>
													Move
												</DropdownMenuItem>
												<DropdownMenuItem
													onClick={() =>
														setIsDeleteDialogOpen(
															true,
														)
													}
												>
													Delete
												</DropdownMenuItem>
											</DropdownMenuContent>
										</DropdownMenu>
									</span>
								</div>
							</div>
							<Textarea
								placeholder='Add description...'
								aria-label='Collection description'
								onCommit={description.flush}
								onChange={description.onChange}
								value={description.value}
								xstyle={styles.description}
							/>
						</section>

						<SubcollectionsPanel collectionId={collectionId} />

						<CollectionCards
							key={collectionId}
							collectionId={collectionId}
						/>
					</div>
				</div>
			</div>
		</div>
	)
}
