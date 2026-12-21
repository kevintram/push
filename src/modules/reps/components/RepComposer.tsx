import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import type { FormEvent } from 'react'
import { useEffect, useRef, useState } from 'react'

import { Button, Textarea } from '~/components/ui'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { ariaKeyShortcuts } from '~/modules/shortcuts/ariaKeyShortcuts'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { scrollFade } from '~/styles/scrollFade'
import { scrollFadeVars } from '~/styles/scrollFade.stylex'
import {
	fontSizes,
	fontWeights,
	lineHeights,
	spacing,
} from '~/styles/tokens.stylex'

import { RatingButtons } from './RatingButtons'
import { useRepComposerState } from './repComposerContext'
import { RepDatePicker } from './RepDatePicker'

const styles = stylex.create({
	composer: {
		gap: spacing.s8,

		padding: 0,
		marginInline: 0,

		blockSize: '100%',
		display: 'flex',
		flexDirection: 'column',
		inlineSize: '100%',
		minInlineSize: 0,
	},
	// Unclipped, so the ratings' focus rings show; the editor below scrolls
	// on its own.
	body: {
		gap: spacing.s12,
		display: 'flex',
		flexBasis: 0,
		flexDirection: 'column',
		flexGrow: 1,
		minBlockSize: 0,
	},
	// The description and notes scroll together as one document; the textareas
	// size to their content and never scroll on their own.
	editor: {
		// Room for a focused field's ring, which this scroll area would
		// otherwise clip: its 2px offset plus its 2px width.
		margin: `calc(${spacing.s4} * -1)`,
		padding: spacing.s4,

		gap: spacing.s8,
		display: 'flex',
		flexBasis: 0,
		flexDirection: 'column',
		flexGrow: 1,
		scrollPaddingBlockEnd: scrollFadeVars.size,
		scrollPaddingBlockStart: scrollFadeVars.size,
		overflowX: 'hidden',
		overflowY: 'auto',
	},
	description: {
		borderStyle: 'none',
		flexShrink: 0,
		fontSize: fontSizes.sm,
		fontWeight: fontWeights.medium,
		lineHeight: lineHeights.body,
		marginBlockStart: spacing.s4,
		overflowWrap: 'anywhere',
	},
	notes: {
		borderStyle: 'none',
		flexGrow: 1,
		flexShrink: 0,
		fontSize: fontSizes.sm,
		fontWeight: fontWeights.regular,
		lineHeight: lineHeights.body,
		minBlockSize: '5rem',
		overflowWrap: 'anywhere',
	},
	footer: {
		alignItems: 'center',
		columnGap: spacing.s8,
		display: 'flex',
		flexShrink: 0,
		justifyContent: 'space-between',
		minBlockSize: spacing.s24,
	},
	footerMetadata: {
		alignItems: 'center',
		columnGap: spacing.s12,
		display: 'flex',
		flexGrow: 1,
		flexShrink: 1,
		flexWrap: 'wrap',
		minInlineSize: 0,
		rowGap: spacing.s4,
	},
})

type RepComposerProps = {
	/** The control to focus when the composer mounts. */
	autoFocus?: 'description' | 'rating'
	/**
	 * Where the rating and submit keys listen: the window around the
	 * composer, so they work from anywhere in it. Defaults to the form.
	 */
	hotkeyTarget?: HTMLElement | React.RefObject<HTMLElement | null> | null
}

/**
 * Fills its container. Cancelling belongs to the window around it, such as
 * the docked composer or its dialog.
 */
export function RepComposer({ autoFocus, hotkeyTarget }: RepComposerProps) {
	const formRef = useRef<HTMLFormElement>(null)
	const keyTarget = hotkeyTarget ?? formRef
	const descriptionRef = useRef<HTMLTextAreaElement>(null)
	const ratingRef = useRef<Pick<HTMLElement, 'focus'>>(null)
	const [isDatePickerOpen, setIsDatePickerOpen] = useState(false)
	const {
		clearFocusRequest,
		draft,
		focusRequest,
		canSubmit,
		isPending,
		setDescription,
		setNotes,
		setRating,
		setDate,
		submit,
	} = useRepComposerState()
	const isSubmitDisabled = !canSubmit

	useEffect(() => {
		if (autoFocus === 'description') descriptionRef.current?.focus()
		else if (autoFocus === 'rating') ratingRef.current?.focus()
	}, [autoFocus])

	// Runs after `autoFocus`, so the shortcut that opened the composer decides
	// where focus lands.
	useEffect(() => {
		if (!focusRequest) return
		if (focusRequest === 'date') setIsDatePickerOpen(true)
		else ratingRef.current?.focus()
		clearFocusRequest()
	}, [focusRequest, clearFocusRequest])

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (!isSubmitDisabled) submit()
	}

	const submitWithHotkey = () => formRef.current?.requestSubmit()
	useHotkey(appHotkeys.createRep, submitWithHotkey, {
		enabled: !isSubmitDisabled,
		target: keyTarget,
	})

	return (
		<form
			aria-label='Add rep'
			onSubmit={handleSubmit}
			ref={formRef}
			{...stylex.props(styles.composer)}
		>
			<div {...stylex.props(styles.body)}>
				<RatingButtons
					disabled={isPending}
					hotkeyTarget={keyTarget}
					onSetRating={setRating}
					rating={draft.rating ?? undefined}
					ref={ratingRef}
				/>
				<div {...stylex.props(styles.editor, scrollFade.y)}>
					<Textarea
						aria-label='Rep description'
						disabled={isPending}
						onChange={event => setDescription(event.target.value)}
						placeholder='Description'
						value={draft.description}
						ref={descriptionRef}
						xstyle={styles.description}
					/>
					<Textarea
						aria-label='Rep notes'
						disabled={isPending}
						onChange={event => setNotes(event.target.value)}
						placeholder='Notes'
						value={draft.notes}
						xstyle={styles.notes}
					/>
				</div>
			</div>
			<footer {...stylex.props(styles.footer)}>
				<div {...stylex.props(styles.footerMetadata)}>
					<RepDatePicker
						date={draft.date}
						disabled={isPending}
						hotkey={appHotkeys.openDatePicker}
						onDateChange={setDate}
						onOpenChange={setIsDatePickerOpen}
						open={isDatePickerOpen}
						size='medium'
					/>
				</div>
				<Button
					aria-keyshortcuts={ariaKeyShortcuts(appHotkeys.createRep)}
					shape='round'
					disabled={isSubmitDisabled}
					type='submit'
				>
					Create rep
					<ShortcutKeys aria-hidden hotkey={appHotkeys.createRep} />
				</Button>
			</footer>
		</form>
	)
}
