import type {
	Collection,
	CollectionDetail,
} from '@convex/validators/collections'
import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'

import { BreadcrumbItem, BreadcrumbLink, BreadcrumbPage } from '~/components/ui'
import { CollectionPathBreadcrumbs } from '~/modules/collections/components/CollectionPathBreadcrumbs'
import { formatBreadcrumbLabel } from '~/modules/collections/utils/formatBreadcrumbLabel'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { breakpoints } from '~/styles/tokens.stylex'

import type { Card } from '../types/rep.types'
import { cardLinkOptions } from '../utils/cardLinkOptions'

const styles = stylex.create({
	// The trail's end, though still a way to the card.
	card: { color: colorsSemantic.textPrimary },
	desktopOnly: {
		display: {
			default: 'none',
			[breakpoints.tablet]: 'block',
		},
	},
})

type RepDialogBreadcrumbsProps = {
	card: Card | undefined
	collection: CollectionDetail | undefined
	/** Called when any breadcrumb link is clicked. */
	onNavigate: () => void
}

export function RepDialogBreadcrumbs({
	card,
	collection,
	onNavigate,
}: RepDialogBreadcrumbsProps) {
	const collections = collection
		? [...(collection.path as Array<Collection>), collection as Collection]
		: []

	// TODO(2): Add a mobile breadcrumb presentation.
	return (
		<div {...stylex.props(styles.desktopOnly)}>
			<CollectionPathBreadcrumbs
				collections={collections}
				onNavigate={onNavigate}
			>
				<BreadcrumbItem>
					{card ? (
						<BreadcrumbLink
							xstyle={styles.card}
							render={
								<Link
									{...cardLinkOptions(card)}
									onClick={onNavigate}
								/>
							}
						>
							{formatBreadcrumbLabel(card.prompt)}
						</BreadcrumbLink>
					) : (
						<BreadcrumbPage>Card</BreadcrumbPage>
					)}
				</BreadcrumbItem>
			</CollectionPathBreadcrumbs>
		</div>
	)
}
