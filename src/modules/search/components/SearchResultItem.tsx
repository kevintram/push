import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'

import { DialogClose } from '~/components/ui'
import { cardLinkOptions } from '~/modules/reps/utils/cardLinkOptions'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { radii, spacing } from '~/styles/tokens.stylex'

import type { SearchResultItem as SearchResultItemModel } from '../utils/searchResults'
import { SearchResultContent } from './SearchResultContent'

const styles = stylex.create({
	item: {
		listStyle: 'none',
	},
	link: {
		gap: spacing.s4,
		paddingBlock: spacing.s12,
		paddingInline: spacing.s12,
		display: 'flex',
		flexDirection: 'column',

		borderRadius: radii.s12,
		textDecoration: 'none',
		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			':focus-visible': colorsSemantic.surfaceTransparentActive,
			':hover': colorsSemantic.surfaceTransparentHover,
		},
		color: colorsSemantic.textPrimary,
	},
})

type SearchResultItemProps = {
	result: SearchResultItemModel
}

export function SearchResultItem({ result }: SearchResultItemProps) {
	const content = <SearchResultContent result={result} />

	return (
		<li {...stylex.props(styles.item)}>
			{result.kind === 'collection' ? (
				<DialogClose
					nativeButton={false}
					render={
						<Link
							params={{ collectionId: result.id }}
							role='link'
							to='/collection/$collectionId'
						/>
					}
					{...stylex.props(styles.link, focusRing.inside)}
				>
					{content}
				</DialogClose>
			) : (
				<DialogClose
					nativeButton={false}
					render={
						<Link
							{...cardLinkOptions({
								_id: result.id,
								collectionId: result.collectionId,
							})}
							role='link'
						/>
					}
					{...stylex.props(styles.link, focusRing.inside)}
				>
					{content}
				</DialogClose>
			)}
		</li>
	)
}
