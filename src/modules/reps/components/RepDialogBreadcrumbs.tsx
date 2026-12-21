import type { Id } from '@convex/_generated/dataModel'
import type {
	Collection,
	CollectionDetail,
} from '@convex/validators/collections'
import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'

import { BreadcrumbItem, BreadcrumbLink } from '~/components/ui'
import { useMediaQuery } from '~/hooks/useMediaQuery'
import { CollectionPathBreadcrumbs } from '~/modules/collections/components/CollectionPathBreadcrumbs'
import { formatBreadcrumbLabel } from '~/modules/collections/utils/formatBreadcrumbLabel'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes } from '~/styles/tokens.stylex'

import type { Card } from '../types/rep.types'

const styles = stylex.create({
	// The trail's end, though still a way to the card.
	card: { color: colorsSemantic.textPrimary },
	cardOnly: {
		overflow: 'hidden',
		fontSize: fontSizes.sm,
		minInlineSize: 0,
		textOverflow: 'ellipsis',
		whiteSpace: 'nowrap',
	},
})

// Below `breakpoints.tablet`, where only the card's title fits.
const NARROW_VIEWPORT = '(width < 768px)'

type RepDialogBreadcrumbsProps = {
	card: Card | undefined
	cardId: Id<'cards'>
	collection: CollectionDetail | undefined
	/** Called when any breadcrumb link is clicked. */
	onNavigate: () => void
}

export function RepDialogBreadcrumbs({
	card,
	cardId,
	collection,
	onNavigate,
}: RepDialogBreadcrumbsProps) {
	const isNarrow = useMediaQuery(NARROW_VIEWPORT)
	const collections = collection
		? [...(collection.path as Array<Collection>), collection as Collection]
		: []

	const cardLink = (
		<BreadcrumbLink
			xstyle={styles.card}
			render={
				<Link
					to='/cards/$cardId'
					params={{ cardId }}
					onClick={onNavigate}
				/>
			}
		>
			{formatBreadcrumbLabel(card?.prompt ?? 'Card')}
		</BreadcrumbLink>
	)

	if (isNarrow) {
		return <div {...stylex.props(styles.cardOnly)}>{cardLink}</div>
	}

	return (
		<CollectionPathBreadcrumbs
			collections={collections}
			onNavigate={onNavigate}
		>
			<BreadcrumbItem>{cardLink}</BreadcrumbItem>
		</CollectionPathBreadcrumbs>
	)
}
