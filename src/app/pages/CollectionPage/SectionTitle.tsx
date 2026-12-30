import type { Section } from '@convex/validators/sections'
import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import { type KeyboardEvent, type MouseEvent, useCallback, useRef } from 'react'

import { Textarea } from '~/components/ui'
import { useAutoSave } from '~/hooks/useAutoSave'
import { useUpdateSection } from '~/modules/collections/api/sectionQueries'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { layout, radii, spacing } from '~/styles/tokens.stylex'

// Typography comes from the section's h3, set by `CardGroupHeader`.
const styles = stylex.create({
	title: {
		// Drops the textarea's border so the title lines up with the card titles.
		borderWidth: 0,

		color: 'inherit',
		letterSpacing: 'inherit',
	},
	// The title as shown when not renaming. Like a card row's link, it
	// stretches over its whole header row, so a click anywhere on the header
	// selects the section, and the row highlights as one piece. `CardGroupHeader`
	// makes the header row the containing block and lifts its actions above.
	label: {
		padding: 0,
		display: 'block',
		inlineSize: '100%',

		fontFamily: 'inherit',
		fontSize: 'inherit',
		fontWeight: 'inherit',
		letterSpacing: 'inherit',
		lineHeight: 'inherit',
		textAlign: 'start',

		borderWidth: 0,
		backgroundColor: 'transparent',
		color: 'inherit',
		cursor: 'default',

		// The click target and the focus ring, over the highlight.
		'::after': {
			insetInline: `calc(${layout.rowBleed} * -1)`,
			content: '""',
			insetBlockEnd: spacing.s4,
			insetBlockStart: `calc(${spacing.s2} * -1)`,
			position: 'absolute',
			zIndex: 1,

			borderRadius: radii.s10,
		},
		// The highlight, behind the header's text. It bleeds past the text like
		// a card row, and stops above the section's rule, centered on the text.
		'::before': {
			insetInline: `calc(${layout.rowBleed} * -1)`,
			content: '""',
			insetBlockEnd: spacing.s4,
			insetBlockStart: `calc(${spacing.s2} * -1)`,
			position: 'absolute',
			zIndex: -1,

			borderRadius: radii.s10,
			backgroundColor: {
				default: colorsSemantic.surfaceTransparent,
				':hover': colorsSemantic.surfaceTransparentHover,
			},
		},
	},
	selected: {
		'::before': {
			backgroundColor: {
				default: colorsSemantic.surfaceTransparentActive,
				':hover': colorsSemantic.surfaceTransparentActive,
			},
		},
	},
	untitled: {
		color: colorsSemantic.textSecondary,
	},
})

type SectionTitleProps = {
	section: Section
	isSelected: boolean
	/** Shows the title as a field, focused, until Enter, Escape, or blur. */
	isRenaming: boolean
	/** Selects the section, or with Shift or Mod extends or toggles it. */
	onSelect: (event: MouseEvent) => void
	onRename: () => void
	onRenameEnd: () => void
}

/**
 * A section's title. A click selects the section; a double click, or Enter
 * while it has focus, renames it in place, saving as the user types.
 */
export function SectionTitle({
	section,
	isSelected,
	isRenaming,
	onSelect,
	onRename,
	onRenameEnd,
}: SectionTitleProps) {
	const updateSection = useUpdateSection()
	const buttonRef = useRef<HTMLButtonElement>(null)

	// Scoped to the button, which otherwise keeps Enter for its click. A
	// click, including a screen reader's, still selects.
	useHotkey(appHotkeys.openSelection, onRename, { target: buttonRef })

	const saveTitle = useCallback(
		(title: string) => {
			if (title === section.title) return

			updateSection.mutate({ sectionId: section._id, title })
		},
		[section, updateSection],
	)

	const title = useAutoSave({
		initialValue: section.title,
		key: `${section._id}:title`,
		onSave: saveTitle,
	})

	// A title is one line, so Enter commits it instead of adding a newline.
	// Escape also ends renaming; the title has been saving all along.
	const handleKeyDown = useCallback(
		(event: KeyboardEvent<HTMLTextAreaElement>) => {
			if (event.key !== 'Enter' && event.key !== 'Escape') return

			event.preventDefault()
			event.currentTarget.blur()
		},
		[],
	)

	if (isRenaming) {
		return (
			<Textarea
				aria-label='Section title'
				autoFocus
				placeholder='Untitled section'
				rows={1}
				onBlur={() => {
					title.flush()
					onRenameEnd()
				}}
				onChange={title.onChange}
				onFocus={event => event.currentTarget.select()}
				onKeyDown={handleKeyDown}
				// Escape ends renaming instead; see handleKeyDown.
				stopEditingOnEscape={false}
				value={title.value}
				xstyle={styles.title}
			/>
		)
	}

	return (
		<button
			type='button'
			data-section-id={section._id}
			ref={buttonRef}
			onClick={onSelect}
			onDoubleClick={onRename}
			{...stylex.props(
				styles.label,
				focusRing.stretched,
				isSelected && styles.selected,
				!title.value && styles.untitled,
			)}
		>
			{title.value || 'Untitled section'}
		</button>
	)
}
