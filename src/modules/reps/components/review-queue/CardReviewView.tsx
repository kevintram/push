import type { Collection } from '@convex/validators/collections'
import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'

import { Button } from '~/components/ui'
import { collectionQueries } from '~/modules/collections/api/collectionQueries'
import { CollectionPathBreadcrumbs } from '~/modules/collections/components/CollectionPathBreadcrumbs'
import { CardFields } from '~/modules/reps/components/CardFields'
import { CardMetadataRow } from '~/modules/reps/components/CardMetadataRow'
import { RepForm, type RepFormProps } from '~/modules/reps/components/RepForm'
import type { Card } from '~/modules/reps/types/rep.types'
import { cardLinkOptions } from '~/modules/reps/utils/cardLinkOptions'
import { deriveCardSrsState } from '~/modules/reps/utils/cardSrs'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { scrollFade } from '~/styles/scrollFade'
import {
	fontSizes,
	iconSizes,
	layout,
	lineHeights,
	spacing,
} from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

import { AnswerToggle } from './AnswerToggle'

// A local string, not a shared constant: StyleX can leave an imported
// at-rule key unresolved in dev, emitting invalid CSS.
const narrow = '@container (width < 480px)'

const styles = stylex.create({
	container: {
		containerType: 'inline-size',
		display: 'flex',
		flexDirection: 'column',
		flexGrow: 1,
		minBlockSize: 0,
		minInlineSize: 0,
	},
	header: {
		paddingBlock: layout.topBarInset,
		paddingInlineEnd: spacing.s8,
		paddingInlineStart: spacing.s16,

		alignItems: 'center',
		columnGap: spacing.s12,
		display: 'flex',
		flexShrink: 0,
		justifyContent: 'space-between',
	},
	open: {
		flexShrink: 0,
		// Keeps its place while the breadcrumbs load.
		marginInlineStart: 'auto',

		color: colorsSemantic.textPrimary,
	},
	scroller: {
		flexBasis: 0,
		flexGrow: 1,
		minBlockSize: 0,
		overflowY: 'auto',
	},
	// Shared by the card and its composer, so their edges line up.
	column: {
		marginInline: 'auto',
		paddingInline: spacing.s16,
		boxSizing: 'border-box',
		inlineSize: '100%',
		maxInlineSize: '704px',
	},
	sides: {
		columnGap: spacing.s32,
		display: 'flex',
		flexDirection: {
			default: 'row',
			[narrow]: 'column',
		},
		paddingBlockEnd: spacing.s24,
		paddingBlockStart: {
			default: spacing.s64,
			[narrow]: spacing.s24,
		},
		rowGap: spacing.s16,
	},
	// Lines text up with the text inside the composer's guess field.
	inset: { paddingInline: spacing.s16 },
	side: {
		flexBasis: {
			default: 0,
			[narrow]: 'auto',
		},
		flexGrow: 1,
		minInlineSize: 0,
	},
	text: {
		fontSize: fontSizes.md,
		lineHeight: lineHeights.body,
	},
	composer: {
		display: 'flex',
		flexDirection: 'column',
		flexShrink: 0,
		paddingBlockEnd: {
			default: spacing.s24,
			[narrow]: spacing.s16,
		},
		rowGap: spacing.s8,
	},
})

type CardReviewViewProps = Pick<
	RepFormProps,
	'onCreated' | 'onUndone' | 'restoredGuess'
> & {
	card: Card
	today: DateString
}

/**
 * The card under review, with a new rep's form under it. Render it with the
 * card's ID as its key, so each card starts hidden with an empty form.
 */
export function CardReviewView({
	card,
	today,
	...formProps
}: CardReviewViewProps) {
	const { data: collection } = useQuery(
		collectionQueries.detail(card.collectionId, { expandPath: true }),
	)
	const isAnswerEmpty = card.answer === ''
	// An empty answer starts shown: a new card needs one written, and it stays
	// shown as it is typed.
	const [isShown, setIsShown] = useState(isAnswerEmpty)
	const isAnswerShown = isShown || isAnswerEmpty

	const toggleAnswer = () => setIsShown(!isAnswerShown)

	useHotkey(
		appHotkeys.toggleAnswer,
		// Held down, it would flicker.
		event => {
			if (!event.repeat) toggleAnswer()
		},
		{ enabled: !isAnswerEmpty },
	)

	return (
		<div {...stylex.props(styles.container)}>
			<header {...stylex.props(styles.header)}>
				{collection ? (
					<CollectionPathBreadcrumbs
						collections={[
							...(collection.path as Array<Collection>),
							collection as Collection,
						]}
					/>
				) : null}
				<Button
					nativeButton={false}
					render={
						<Link
							{...cardLinkOptions(card)}
							// Base UI marks non-native buttons as `button`.
							role='link'
						/>
					}
					shape='round'
					size='tiny'
					variant='secondary'
					xstyle={styles.open}
				>
					Open
					<ArrowUpRight aria-hidden='true' size={iconSizes.xs} />
				</Button>
			</header>
			<div {...stylex.props(styles.scroller, scrollFade.y)}>
				<div {...stylex.props(styles.column)}>
					<div {...stylex.props(styles.sides, styles.inset)}>
						<CardFields
							card={card}
							answerBoxXstyle={styles.side}
							answerXstyle={styles.text}
							isAnswerShown={isAnswerShown}
							promptXstyle={[styles.side, styles.text]}
						/>
					</div>
				</div>
			</div>
			<div {...stylex.props(styles.column, styles.composer)}>
				<div {...stylex.props(styles.inset)}>
					<CardMetadataRow
						card={card}
						end={
							isAnswerEmpty ? null : (
								<AnswerToggle
									isShown={isAnswerShown}
									onToggle={toggleAnswer}
								/>
							)
						}
						hasHotkeys
						srs={deriveCardSrsState(card, today)}
						today={today}
					/>
				</div>
				<RepForm {...formProps} cardId={card._id} />
			</div>
		</div>
	)
}
