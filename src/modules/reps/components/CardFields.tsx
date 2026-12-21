import type { StyleXStyles } from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useEffect, useRef, useState } from 'react'

import { Textarea } from '~/components/ui'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'

import { useHideMode } from '../hide-mode/useHideMode'
import { useCardField } from '../hooks/useCardField'
import type { Card } from '../types/rep.types'
import { takePromptFocus } from '../utils/newCardFocus'
import { Hideable } from './Hideable'

type CardFieldsProps = {
	card: Card
	/** Styles for the prompt's field. */
	promptXstyle?: StyleXStyles
	/** Styles for the answer's field. */
	answerXstyle?: StyleXStyles
	/** Styles for the box around the answer and its cover. */
	answerBoxXstyle?: StyleXStyles
	/** Styles for the answer's cover. */
	coverXstyle?: StyleXStyles
}

/**
 * A card's prompt and answer, edited in place, with the answer covered in hide
 * mode. Renders two siblings for the parent to lay out.
 */
export function CardFields({
	card,
	promptXstyle,
	answerXstyle,
	answerBoxXstyle,
	coverXstyle,
}: CardFieldsProps) {
	const cardId = card._id
	const { hideMode } = useHideMode()
	// Reveals reset on another card or hide mode change. An empty answer
	// starts revealed: there is nothing to hide, and a new card needs one
	// written. It stays revealed as it is typed.
	const revealKey = `${cardId}:${hideMode}`
	const [revealed, setRevealed] = useState(() => ({
		key: revealKey,
		answer: card.answer === '',
	}))
	if (revealed.key !== revealKey) {
		setRevealed({
			key: revealKey,
			answer: card.answer === '',
		})
	}
	const setAnswerRevealed = (answer: boolean) =>
		setRevealed(current => ({ ...current, answer }))
	const promptRef = useRef<HTMLTextAreaElement>(null)

	useEffect(() => {
		if (takePromptFocus(cardId)) promptRef.current?.focus()
	}, [cardId])

	const isAnswerShown = hideMode === 'off' || revealed.answer

	useHotkey(appHotkeys.reveal, () => setAnswerRevealed(true), {
		enabled: !isAnswerShown,
	})

	const prompt = useCardField({
		field: 'prompt',
		cardId,
		value: card.prompt,
	})
	const answer = useCardField({
		field: 'answer',
		cardId,
		value: card.answer,
	})

	return (
		<>
			<Textarea
				aria-label='Card prompt'
				placeholder='Prompt'
				ref={promptRef}
				onCommit={prompt.flush}
				onChange={prompt.onChange}
				value={prompt.value}
				xstyle={promptXstyle}
			/>
			<Hideable
				overlayXstyle={coverXstyle}
				revealed={isAnswerShown}
				onRevealedChange={setAnswerRevealed}
				revealHotkey={appHotkeys.reveal}
				xstyle={answerBoxXstyle}
			>
				<Textarea
					aria-label='Card answer'
					placeholder='Answer'
					onCommit={answer.flush}
					onChange={answer.onChange}
					value={answer.value}
					xstyle={answerXstyle}
				/>
			</Hideable>
		</>
	)
}
