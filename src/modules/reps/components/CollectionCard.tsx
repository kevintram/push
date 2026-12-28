import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import { Link, useNavigate } from '@tanstack/react-router'
import { type MouseEvent, useState } from 'react'

import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	layout,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

import { useHideMode } from '../hide-mode/useHideMode'
import { useIsCurrentCard } from '../hooks/useCurrentCard'
import type { Card, CardSrsState } from '../types/rep.types'
import { isOwnControl } from '../utils/isOwnControl'
import { AnswerToggle } from './AnswerToggle'
import { CardMetadataRow } from './CardMetadataRow'
import { Hideable } from './Hideable'

// A local string, not a shared constant: StyleX can leave an imported
// at-rule key unresolved in dev, emitting invalid CSS.
const narrow = '@container (width < 480px)'

// A retired card is out of every review queue, so its text recedes. The status
// toggles and menu use their own colors, so they keep their contrast and the
// card can be brought back.
const retiredTheme = stylex.createTheme(colorsSemantic, {
	textPrimary: colorsSemantic.textTertiary,
	textSecondary: colorsSemantic.textTertiary,
	borderPrimary: colorsSemantic.borderSubtle,
})

const styles = stylex.create({
	card: {
		paddingBlock: spacing.s8,

		display: 'flex',
		flexDirection: 'column',
		// Keeps the highlight behind this card's own text.
		isolation: 'isolate',
		// Contains the link's stretched target and the highlight.
		position: 'relative',
		rowGap: spacing.s6,

		// Set here, not inherited, so `retiredTheme` reaches it.
		color: colorsSemantic.textPrimary,
		cursor: 'pointer',
		overflowWrap: 'anywhere',

		// The highlight. It bleeds past the text like the section titles.
		'::before': {
			insetBlock: 0,
			insetInline: `calc(${layout.rowBleed} * -1)`,
			content: '""',
			position: 'absolute',
			zIndex: -1,

			borderRadius: radii.s12,
			backgroundColor: {
				default: colorsSemantic.surfaceTransparent,
				// Marks the card whose reps or menu are open.
				':has([data-popup-open])': colorsSemantic.surfaceTertiary,
				':hover': colorsSemantic.surfaceTertiary,
			},
		},
	},
	// Adjacent active cards join into one block, squaring the corners where
	// they meet. Each card marks itself `data-active` for its neighbors.
	active: {
		'::before': {
			backgroundColor: {
				default: colorsSemantic.surfaceTransparentActive,
				':hover': colorsSemantic.surfaceTransparentActive,
			},
			borderEndEndRadius: {
				default: radii.s12,
				':has(+ [data-active])': 0,
			},
			borderEndStartRadius: {
				default: radii.s12,
				':has(+ [data-active])': 0,
			},
			borderStartEndRadius: {
				default: radii.s12,
				':is([data-active] + *)': 0,
			},
			borderStartStartRadius: {
				default: radii.s12,
				':is([data-active] + *)': 0,
			},
		},
	},
	sides: {
		columnGap: spacing.s32,
		display: 'flex',
		flexDirection: {
			default: 'row',
			[narrow]: 'column',
		},
		rowGap: spacing.s8,
	},
	side: {
		flexBasis: {
			default: 0,
			[narrow]: 'auto',
		},
		flexGrow: 1,
		minInlineSize: 0,

		fontSize: fontSizes.md,
		lineHeight: lineHeights.body,
		whiteSpace: 'pre-wrap',
	},
	prompt: {
		textDecoration: 'none',
		color: 'inherit',
		outlineStyle: 'none',

		// Stretched over the card, so the whole card is the target.
		'::after': {
			insetBlock: 0,
			insetInline: `calc(${layout.rowBleed} * -1)`,
			content: '""',
			position: 'absolute',

			borderRadius: radii.s12,

			outlineColor: {
				default: colorsSemantic.surfaceTransparent,
				':focus-visible': colorsSemantic.borderFocus,
			},
			outlineOffset: '-2px',
			outlineStyle: 'solid',
			outlineWidth: '2px',
		},
	},
	answer: { color: colorsSemantic.textSecondary },
	// Quiet on a card not in use, unless it holds keyboard focus or has its reps
	// or menu open. Always shown on touch, where no card is hovered.
	quietToggle: {
		opacity: {
			default: null,
			'@media (hover: hover)': {
				default: 0,
				[stylex.when.ancestor(':has(:focus-visible)')]: 1,
				[stylex.when.ancestor(':has([data-popup-open])')]: 1,
			},
		},
	},
	// Above the stretched target. Its buttons take their own clicks, and a click
	// between them is forwarded to the card.
	raised: {
		position: 'relative',
		zIndex: 1,
	},
})

type CollectionCardProps = {
	card: Card
	srs: CardSrsState
	today: DateString
	active: boolean
	/**
	 * Run on a click, with its Shift and Mod keys left to the caller. A double
	 * click opens the card. Middle-clicks still open it in a new tab, and Enter
	 * on the focused link still opens it.
	 */
	onSelect: (event: MouseEvent) => void
}

/**
 * A card on the collection page: its prompt beside its answer, with its
 * metadata always along the bottom.
 */
export function CollectionCard({
	card,
	srs,
	today,
	active,
	onSelect,
}: CollectionCardProps) {
	const navigate = useNavigate()
	const isCurrent = useIsCurrentCard(card._id)
	const { hideMode } = useHideMode()
	// Turning hide mode off and on again hides the answer again.
	const [answer, setAnswer] = useState({ hideMode, isShown: false })
	if (answer.hideMode !== hideMode) {
		setAnswer({ hideMode, isShown: false })
	}
	const canHide = hideMode === 'on' && card.answer !== ''
	const isAnswerShown = !canHide || answer.isShown
	const toggleAnswer = () => setAnswer({ hideMode, isShown: !isAnswerShown })

	// Every selected card shows its answer, so the key is meant to be shared.
	useHotkey(appHotkeys.reveal, toggleAnswer, {
		conflictBehavior: 'allow',
		enabled: active && !isAnswerShown,
	})

	const open = () =>
		void navigate({ to: '/cards/$cardId', params: { cardId: card._id } })

	const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
		// A keyboard click has no detail, and an Alt-click keeps its browser
		// meaning.
		if (event.detail === 0 || event.altKey) return

		event.preventDefault()
		onSelect(event)
	}

	return (
		<li
			data-active={active || undefined}
			data-collection-row
			{...stylex.props(
				styles.card,
				active && styles.active,
				card.retiredAt !== undefined && retiredTheme,
				stylex.defaultMarker(),
			)}
		>
			<div {...stylex.props(styles.sides)}>
				<div {...stylex.props(styles.side)}>
					<Link
						to='/cards/$cardId'
						params={{ cardId: card._id }}
						data-card-id={card._id}
						onClick={handleLinkClick}
						onDoubleClick={open}
						{...stylex.props(styles.prompt)}
					>
						{card.prompt.trim() || 'Untitled'}
					</Link>
				</div>
				<Hideable
					hidden={!isAnswerShown}
					xstyle={[styles.side, styles.answer]}
				>
					{card.answer}
				</Hideable>
			</div>
			<div
				// The buttons inside answer for themselves.
				onClick={event => {
					if (!isOwnControl(event)) onSelect(event)
				}}
				onDoubleClick={event => {
					if (!isOwnControl(event)) open()
				}}
				{...stylex.props(styles.raised)}
			>
				<CardMetadataRow
					card={card}
					srs={srs}
					today={today}
					end={
						<AnswerToggle
							isShown={isAnswerShown}
							onToggle={canHide ? toggleAnswer : undefined}
							xstyle={!isCurrent && !active && styles.quietToggle}
						/>
					}
				/>
			</div>
		</li>
	)
}
