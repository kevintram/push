import type { Id } from '@convex/_generated/dataModel'
import type { RepCreate } from '@convex/validators/reps'
import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import { ArrowUp } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'

import {
	Button,
	Textarea,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from '~/components/ui'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { ariaKeyShortcuts } from '~/modules/shortcuts/ariaKeyShortcuts'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	buttonSizes,
	iconSizes,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'
import { todayIso } from '~/utils/date'

import { useCreateRep } from '../api/repQueries'
import type { Rating } from '../types/rep.types'
import { RatingButtons } from './RatingButtons'

const styles = stylex.create({
	// One box around the guess and the row under it. It takes the guess's focus
	// ring, as the field has no edge of its own.
	form: {
		paddingBlock: spacing.s8,
		paddingInline: spacing.s8,

		display: 'flex',
		flexDirection: 'column',
		rowGap: spacing.s8,

		// Follows the round ends of the tray and button inside the padding.
		borderRadius: `calc(${buttonSizes.medium} / 2 + ${spacing.s8})`,
		backgroundColor: colorsSemantic.surfacePrimary,
		// The border is a shadow so it takes no room from the padding.
		boxShadow: `inset 0 0 0 1px ${colorsSemantic.borderPrimary}, 0 1px 3px ${colorsSemantic.shadowSubtle}`,
		outlineColor: {
			default: colorsSemantic.surfaceTransparent,
			':has(textarea:focus-visible)': colorsSemantic.borderFocus,
		},
		outlineOffset: '-2px',
		outlineStyle: 'solid',
		outlineWidth: '2px',
	},
	guess: {
		marginBlock: 0,
		marginInline: 0,
		paddingBlock: spacing.s6,
		paddingInline: spacing.s8,

		borderRadius: radii.s12,
		borderStyle: 'none',
		outlineStyle: 'none',

		boxSizing: 'border-box',
		inlineSize: '100%',
		maxBlockSize: '160px',
		minBlockSize: '36px',

		lineHeight: lineHeights.body,
		overflowWrap: 'anywhere',
		overflowY: 'auto',
		'::placeholder': { color: colorsSemantic.textTertiary },
	},
	row: {
		alignItems: 'center',
		columnGap: spacing.s8,
		display: 'flex',
	},
	tray: { flexGrow: 1 },
	submit: {
		flexShrink: 0,
	},
})

/** What an undone rep had, to start its form from. */
export type RepFormDraft = Pick<RepCreate, 'guess'> & { rating: Rating }

export type RepFormProps = {
	cardId: Id<'cards'>
	onCreated: () => void
	restoredDraft?: RepFormDraft
	/** Called when a rep is undone after its form has unmounted. */
	onUndone?: (draft: RepFormDraft) => void
}

/** Creates a rep for today from a guess and a rating, which is required. */
export function RepForm({
	cardId,
	onCreated,
	restoredDraft,
	onUndone,
}: RepFormProps) {
	const formRef = useRef<HTMLFormElement>(null)
	const [guess, setGuess] = useState(restoredDraft?.guess ?? '')
	const [rating, setRating] = useState(restoredDraft?.rating)
	// An undo can land after this form is gone, as when the review queue has
	// moved on from its card.
	const isMounted = useRef(false)
	useEffect(() => {
		isMounted.current = true
		return () => {
			isMounted.current = false
		}
	}, [])
	const { isPending, mutate } = useCreateRep({
		onUndone: rep => {
			if (isMounted.current) {
				setGuess(rep.guess ?? '')
				setRating(rep.rating)
			} else {
				onUndone?.({ guess: rep.guess, rating: rep.rating })
			}
		},
	})
	const canSubmit = rating !== undefined && !isPending

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (!canSubmit) return
		mutate(
			{ cardId, date: todayIso(), guess, rating },
			{
				onSuccess: () => {
					setGuess('')
					setRating(undefined)
					onCreated()
				},
			},
		)
	}

	useHotkey(appHotkeys.createRep, () => formRef.current?.requestSubmit(), {
		enabled: canSubmit,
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
				disabled={isPending}
				onChange={event => setGuess(event.target.value)}
				placeholder='Add guess…'
				rows={1}
				value={guess}
				xstyle={styles.guess}
			/>
			<div {...stylex.props(styles.row)}>
				<RatingButtons
					disabled={isPending}
					onSetRating={setRating}
					rating={rating}
					xstyle={styles.tray}
				/>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-keyshortcuts={ariaKeyShortcuts(
									appHotkeys.createRep,
								)}
								aria-label='Create rep'
								disabled={!canSubmit}
								iconOnly
								shape='round'
								size='medium'
								type='submit'
								xstyle={styles.submit}
							>
								<ArrowUp
									aria-hidden='true'
									size={iconSizes.md}
								/>
							</Button>
						}
					/>
					<TooltipContent>
						Create rep
						<ShortcutKeys hotkey={appHotkeys.createRep} />
					</TooltipContent>
				</Tooltip>
			</div>
		</form>
	)
}
