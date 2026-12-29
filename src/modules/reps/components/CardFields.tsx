import type { StyleXStyles } from '@stylexjs/stylex'
import { useEffect, useRef } from 'react'

import { Textarea } from '~/components/ui'

import { useCardField } from '../hooks/useCardField'
import type { Card } from '../types/rep.types'
import { takePromptFocus } from '../utils/newCardFocus'
import { Hideable } from './Hideable'

type CardFieldsProps = {
	card: Card
	isAnswerShown?: boolean
	/** Styles for the prompt's field. */
	promptXstyle?: StyleXStyles
	/** Styles for the answer's field. */
	answerXstyle?: StyleXStyles
	/** Styles for the box around the answer. */
	answerBoxXstyle?: StyleXStyles
}

/**
 * A card's prompt and answer, edited in place. Renders two siblings for the
 * parent to lay out.
 */
export function CardFields({
	card,
	isAnswerShown = true,
	promptXstyle,
	answerXstyle,
	answerBoxXstyle,
}: CardFieldsProps) {
	const cardId = card._id
	const promptRef = useRef<HTMLTextAreaElement>(null)

	useEffect(() => {
		if (takePromptFocus(cardId)) promptRef.current?.focus()
	}, [cardId])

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
			<Hideable hidden={!isAnswerShown} xstyle={answerBoxXstyle}>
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
