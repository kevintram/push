import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import { type FormEvent, type RefObject, useRef, useState } from 'react'

import { Button, Textarea } from '~/components/ui'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { ariaKeyShortcuts } from '~/modules/shortcuts/ariaKeyShortcuts'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { lineHeights, radii, spacing } from '~/styles/tokens.stylex'
import { todayIso } from '~/utils/date'

import { useCreateRep } from '../api/repQueries'
import type { Rating } from '../types/rep.types'
import { RatingButtons } from './RatingButtons'

const styles = stylex.create({
	form: {
		display: 'flex',
		flexDirection: 'column',
		rowGap: spacing.s8,
	},
	guess: {
		paddingBlock: spacing.s6,
		paddingInline: spacing.s8,

		borderColor: {
			default: colorsSemantic.borderSubtle,
			':focus': colorsSemantic.borderPrimary,
		},
		borderRadius: radii.s12,
		borderStyle: 'solid',
		borderWidth: '1px',
		backgroundColor: colorsSemantic.surfaceSecondary,

		boxSizing: 'border-box',
		maxBlockSize: '160px',
		minBlockSize: '36px',

		lineHeight: lineHeights.body,
		overflowWrap: 'anywhere',
		overflowY: 'auto',
	},
	submit: { alignSelf: 'flex-end' },
})

type RepFormProps = {
	cardId: Id<'cards'>
	/**
	 * Where the rating and submit keys listen: whatever surrounds the form, so
	 * they work from anywhere in it.
	 */
	hotkeyTarget: HTMLElement | RefObject<HTMLElement | null> | null
	onCreated: () => void
}

/** Creates a rep for today from a guess and a rating, which is required. */
export function RepForm({ cardId, hotkeyTarget, onCreated }: RepFormProps) {
	const formRef = useRef<HTMLFormElement>(null)
	const [guess, setGuess] = useState('')
	const [rating, setRating] = useState<Rating>()
	const { isPending, mutate } = useCreateRep()
	const canSubmit = rating !== undefined && !isPending

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (!canSubmit) return
		mutate(
			{ cardId, date: todayIso(), guess, rating },
			{ onSuccess: onCreated },
		)
	}

	useHotkey(appHotkeys.createRep, () => formRef.current?.requestSubmit(), {
		enabled: canSubmit,
		target: hotkeyTarget,
	})

	return (
		<form
			aria-label='New rep'
			onSubmit={handleSubmit}
			ref={formRef}
			{...stylex.props(styles.form)}
		>
			<Textarea
				aria-label='Guess'
				autoFocus
				disabled={isPending}
				onChange={event => setGuess(event.target.value)}
				placeholder='Guess…'
				rows={1}
				// Escape leaves the form instead.
				stopEditingOnEscape={false}
				value={guess}
				xstyle={styles.guess}
			/>
			<RatingButtons
				disabled={isPending}
				hotkeyTarget={hotkeyTarget}
				onSetRating={setRating}
				rating={rating}
			/>
			<Button
				aria-keyshortcuts={ariaKeyShortcuts(appHotkeys.createRep)}
				disabled={!canSubmit}
				shape='round'
				type='submit'
				xstyle={styles.submit}
			>
				Create rep
				<ShortcutKeys aria-hidden hotkey={appHotkeys.createRep} />
			</Button>
		</form>
	)
}
