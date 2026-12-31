import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState } from 'react'

import { Textarea } from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	buttonSizes,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'
import { todayIso } from '~/utils/date'

import { useCreateRep } from '../api/repQueries'
import type { Rating } from '../types/rep.types'
import { RatingButtons } from './RatingButtons'

const styles = stylex.create({
	// One box around the guess and the ratings under it. It takes the guess's
	// focus ring, as the field has no edge of its own.
	form: {
		paddingBlock: spacing.s8,
		paddingInline: spacing.s8,

		display: 'flex',
		flexDirection: 'column',
		rowGap: spacing.s8,

		// Follows the round ends of the tray inside the padding.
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
})

export type RepFormProps = {
	cardId: Id<'cards'>
	onCreated: () => void
	/** The guess of an undone rep, to start from. */
	restoredGuess?: string
	/** Called with the guess of a rep undone after its form has unmounted. */
	onUndone?: (guess: string) => void
}

/** Creates a rep for today with the guess, as soon as a rating is picked. */
export function RepForm({
	cardId,
	onCreated,
	restoredGuess = '',
	onUndone,
}: RepFormProps) {
	const [guess, setGuess] = useState(restoredGuess)
	// An undo can land after this form is gone, as when the review queue has
	// moved on from its card.
	const isMounted = useRef(false)
	useEffect(() => {
		isMounted.current = true
		return () => {
			isMounted.current = false
		}
	}, [])
	const { isPending, mutate, variables } = useCreateRep({
		onUndone: rep => {
			const undoneGuess = rep.guess ?? ''
			if (isMounted.current) setGuess(undoneGuess)
			else onUndone?.(undoneGuess)
		},
	})

	const create = (rating: Rating) => {
		mutate(
			{ cardId, date: todayIso(), guess, rating },
			{
				onSuccess: () => {
					setGuess('')
					onCreated()
				},
			},
		)
	}

	return (
		<section aria-label='New rep' {...stylex.props(styles.form)}>
			<Textarea
				aria-label='Guess'
				disabled={isPending}
				onChange={event => setGuess(event.target.value)}
				placeholder='Add guess…'
				rows={1}
				value={guess}
				xstyle={styles.guess}
			/>
			<RatingButtons
				actsOnPick
				disabled={isPending}
				onSetRating={create}
				// Shows the pick while its rep is being created.
				rating={isPending ? variables.rating : undefined}
			/>
		</section>
	)
}
