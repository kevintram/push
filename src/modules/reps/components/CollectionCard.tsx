import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import {
	type FocusEvent,
	type KeyboardEvent,
	type MouseEvent,
	useRef,
} from 'react'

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

import type { EditableCardField } from '../hooks/useCardField'
import type { Card, CardSrsState } from '../types/rep.types'
import { isCardClick } from '../utils/isCardClick'
import { CardFields } from './CardFields'
import { CardMetadataRow } from './CardMetadataRow'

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
		// Contains the highlight and the focus ring.
		position: 'relative',
		rowGap: spacing.s6,

		// Set here, not inherited, so `retiredTheme` reaches it.
		color: colorsSemantic.textPrimary,
		cursor: 'default',
		overflowWrap: 'anywhere',
		// A double tap edits instead of zooming.
		touchAction: 'manipulation',
		// Clicks select cards here, not their text.
		userSelect: 'none',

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
	// Unfilled, even on hover: a fill reads as selected.
	editing: {
		userSelect: 'auto',
		'::before': {
			backgroundColor: {
				default: colorsSemantic.surfacePrimary,
				':has([data-popup-open])': colorsSemantic.surfacePrimary,
				':hover': colorsSemantic.surfacePrimary,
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
		// Leaves an empty side a line to click.
		minBlockSize: '1lh',
		minInlineSize: 0,

		fontSize: fontSizes.md,
		lineHeight: lineHeights.body,
		whiteSpace: 'pre-wrap',
	},
	prompt: {
		padding: 0,
		borderWidth: 0,
		backgroundColor: 'transparent',
		color: 'inherit',
		cursor: 'inherit',
		display: 'block',
		fontFamily: 'inherit',
		fontSize: 'inherit',
		inlineSize: '100%',
		lineHeight: 'inherit',
		outlineStyle: 'none',
		overflowWrap: 'inherit',
		textAlign: 'start',
		userSelect: 'inherit',
		whiteSpace: 'inherit',

		// The focus ring, around the whole card.
		'::after': {
			insetBlock: 0,
			insetInline: `calc(${layout.rowBleed} * -1)`,
			content: '""',
			pointerEvents: 'none',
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
	// Lines the fields' text up with the text they replace.
	field: { borderWidth: 0 },
})

type CollectionCardProps = {
	card: Card
	srs: CardSrsState
	today: DateString
	active: boolean
	/** The field editing starts in, or null while the card is only shown. */
	editingFrom: EditableCardField | null
	/**
	 * Run on a click, or Escape while editing, with its Shift and Mod keys
	 * left to the caller.
	 */
	onSelect: (event: MouseEvent | KeyboardEvent) => void
	/** Run on a double click on the text, or Enter while the card has focus. */
	onEdit: (field: EditableCardField) => void
	/**
	 * Run on Escape, or once focus leaves the text, with whether both fields
	 * were left blank.
	 */
	onEditEnd: (isBlank: boolean) => void
}

/**
 * A card on the collection page: its prompt beside its answer, both edited in
 * place, with its metadata always along the bottom.
 */
export function CollectionCard({
	card,
	srs,
	today,
	active,
	editingFrom,
	onSelect,
	onEdit,
	onEditEnd,
}: CollectionCardProps) {
	const promptRef = useRef<HTMLButtonElement>(null)
	const isEditing = editingFrom !== null

	// Scoped to the button, which otherwise keeps Enter for its click. A
	// click, including a screen reader's, still selects.
	useHotkey(appHotkeys.openSelection, () => onEdit('prompt'), {
		target: promptRef,
	})

	const handleDoubleClick = (field: EditableCardField, event: MouseEvent) => {
		// Those keys change the selection, however fast the clicks.
		if (event.shiftKey || event.metaKey || event.ctrlKey) return

		onEdit(field)
	}

	const handleFieldsBlur = (event: FocusEvent<HTMLElement>) => {
		const isStillInFields = event.currentTarget.contains(
			event.relatedTarget,
		)
		// Switching to another window blurs the field but leaves it active.
		const isWindowBlur = document.activeElement === event.target
		if (isStillInFields || isWindowBlur) return

		// Read from the fields, since `card` may not have their latest text.
		const fields = [...event.currentTarget.querySelectorAll('textarea')]
		onEditEnd(fields.every(field => !field.value.trim()))
	}

	const handleFieldsKeyDown = (event: KeyboardEvent) => {
		// The Enter that started editing repeats here while it is held.
		if (event.key === 'Enter' && event.repeat) event.preventDefault()
		// Escape in an input method only closes its suggestions.
		if (event.key !== 'Escape' || event.nativeEvent.isComposing) return

		event.preventDefault()
		// Focus follows the selection. Selected first, so that ending the edit
		// can select something else if the card goes away.
		onSelect(event)
		// Blurring saves the text and ends editing.
		const field = event.target as HTMLElement
		field.blur()
	}

	return (
		<li
			data-active={active || undefined}
			data-collection-row
			// Keeps the cursor when the press is between or around the fields.
			onMouseDown={event => {
				const isField = event.target instanceof HTMLTextAreaElement
				if (isEditing && !isField && isCardClick(event)) {
					event.preventDefault()
				}
			}}
			// The buttons inside answer for themselves.
			onClick={event => {
				if (!isEditing && isCardClick(event)) onSelect(event)
			}}
			{...stylex.props(
				styles.card,
				active && styles.active,
				isEditing && styles.editing,
				card.retiredAt !== undefined && retiredTheme,
			)}
		>
			{isEditing ? (
				<div
					onBlur={handleFieldsBlur}
					onKeyDown={handleFieldsKeyDown}
					{...stylex.props(styles.sides)}
				>
					<CardFields
						card={card}
						initialField={editingFrom}
						// Escape ends editing instead; see handleFieldsKeyDown.
						stopEditingOnEscape={false}
						promptXstyle={[styles.side, styles.field]}
						answerBoxXstyle={styles.side}
						answerXstyle={[styles.field, styles.answer]}
					/>
				</div>
			) : (
				<div {...stylex.props(styles.sides)}>
					<div
						onDoubleClick={event =>
							handleDoubleClick('prompt', event)
						}
						{...stylex.props(styles.side)}
					>
						<button
							type='button'
							data-card-id={card._id}
							ref={promptRef}
							onClick={onSelect}
							{...stylex.props(styles.prompt)}
						>
							{card.prompt.trim() ? card.prompt : 'Untitled'}
						</button>
					</div>
					<div
						onDoubleClick={event =>
							handleDoubleClick('answer', event)
						}
						{...stylex.props(styles.side, styles.answer)}
					>
						{card.answer}
					</div>
				</div>
			)}
			<CardMetadataRow card={card} srs={srs} today={today} />
		</li>
	)
}
