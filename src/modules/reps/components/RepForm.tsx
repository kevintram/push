import type { Id } from '@convex/_generated/dataModel'
import type { RepCreate } from '@convex/validators/reps'
import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import {
	type FormEvent,
	type RefObject,
	useEffect,
	useRef,
	useState,
} from 'react'

import { Button, Textarea } from '~/components/ui'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { ariaKeyShortcuts } from '~/modules/shortcuts/ariaKeyShortcuts'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, lineHeights, radii, spacing } from '~/styles/tokens.stylex'
import { todayIso } from '~/utils/date'

import { useCreateRep } from '../api/repQueries'
import type { Rating } from '../types/rep.types'
import { RatingButtons } from './RatingButtons'

// A local string, not a shared constant: StyleX can leave an imported
// at-rule key unresolved in dev, emitting invalid CSS. Narrower than this, the
// tray is a menu, which fits beside the button again.
const stacked = '@container (352px <= width < 480px)'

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
	// On a page the tray and button share a line while they fit.
	pageRow: {
		columnGap: spacing.s8,
		display: 'flex',
		flexDirection: {
			default: 'row',
			[stacked]: 'column',
		},
		rowGap: spacing.s8,
	},
	pageGuess: {
		borderColor: {
			default: colorsSemantic.borderSubtle,
			':focus': colorsSemantic.borderFocus,
		},
		paddingInline: spacing.s16,
		backgroundColor: {
			default: colorsSemantic.surfaceSecondary,
			':focus': colorsSemantic.surfacePicked,
		},
		boxShadow: {
			default: 'none',
			':focus': `0 0 0 3px color-mix(in srgb, ${colorsSemantic.borderFocus} 20%, transparent)`,
		},
	},
	pageTray: { flexGrow: 1 },
	// Small enough beside the tray to leave it room for its keys.
	pageSubmit: {
		flexShrink: 0,
		fontSize: fontSizes.sm,
	},
})

/** What an undone rep had, to start its form from. */
export type RepFormDraft = Pick<RepCreate, 'guess'> & { rating: Rating }

export type RepFormProps = {
	cardId: Id<'cards'>
	/**
	 * `popover` starts in the guess and leaves Escape to the popover. `page` is
	 * always on screen, so it leaves focus alone until its key is pressed.
	 */
	variant: 'popover' | 'page'
	/**
	 * Where the rating and submit keys listen: whatever surrounds the form, so
	 * they work from anywhere in it. Defaults to the whole page.
	 */
	hotkeyTarget?: HTMLElement | RefObject<HTMLElement | null> | null
	onCreated: () => void
	restoredDraft?: RepFormDraft
	/** Called when a rep is undone after its form has unmounted. */
	onUndone?: (draft: RepFormDraft) => void
}

/** Creates a rep for today from a guess and a rating, which is required. */
export function RepForm({
	cardId,
	variant,
	hotkeyTarget,
	onCreated,
	restoredDraft,
	onUndone,
}: RepFormProps) {
	const isPage = variant === 'page'
	const formRef = useRef<HTMLFormElement>(null)
	const [guess, setGuess] = useState(restoredDraft?.guess ?? '')
	const [rating, setRating] = useState(restoredDraft?.rating)
	const guessRef = useRef<HTMLTextAreaElement>(null)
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
		target: hotkeyTarget,
	})

	useHotkey(appHotkeys.newRep, () => guessRef.current?.focus(), {
		enabled: isPage && !isPending,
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
				autoFocus={!isPage}
				disabled={isPending}
				onChange={event => setGuess(event.target.value)}
				placeholder='Guess…'
				ref={guessRef}
				rows={1}
				// In a popover, Escape leaves the form instead.
				stopEditingOnEscape={isPage}
				value={guess}
				xstyle={[styles.guess, isPage && styles.pageGuess]}
			/>
			<div {...stylex.props(isPage ? styles.pageRow : styles.form)}>
				<RatingButtons
					disabled={isPending}
					hotkeyTarget={hotkeyTarget}
					onSetRating={setRating}
					rating={rating}
					xstyle={isPage && styles.pageTray}
				/>
				<Button
					aria-keyshortcuts={ariaKeyShortcuts(appHotkeys.createRep)}
					disabled={!canSubmit}
					shape='round'
					type='submit'
					xstyle={[styles.submit, isPage && styles.pageSubmit]}
				>
					Create rep
					<ShortcutKeys aria-hidden hotkey={appHotkeys.createRep} />
				</Button>
			</div>
		</form>
	)
}
