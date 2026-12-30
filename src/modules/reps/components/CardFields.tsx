import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef } from 'react'

import { Textarea } from '~/components/ui'

import { type EditableCardField, useCardField } from '../hooks/useCardField'
import type { Card } from '../types/rep.types'
import { takePromptFocus } from '../utils/newCardFocus'

const styles = stylex.create({
	// Keeps its space, so nothing moves when it shows.
	hidden: { visibility: 'hidden' },
})

type CardFieldsProps = {
	card: Card
	/** Focuses this field as the fields mount, at the end of its text. */
	initialField?: EditableCardField
	/** See `Textarea`. */
	stopEditingOnEscape?: boolean
	isAnswerShown?: boolean
	/** Styles for the prompt's field. */
	promptXstyle?: stylex.StyleXStyles
	/** Styles for the answer's field. */
	answerXstyle?: stylex.StyleXStyles
	/** Styles for the box around the answer. */
	answerBoxXstyle?: stylex.StyleXStyles
}

/**
 * A card's prompt and answer, edited in place. Renders two siblings for the
 * parent to lay out.
 */
export function CardFields({
	card,
	initialField,
	stopEditingOnEscape,
	isAnswerShown = true,
	promptXstyle,
	answerXstyle,
	answerBoxXstyle,
}: CardFieldsProps) {
	const cardId = card._id
	const promptRef = useRef<HTMLTextAreaElement>(null)
	const answerRef = useRef<HTMLTextAreaElement>(null)
	const initialFieldRef = useRef(initialField)

	useEffect(() => {
		if (!initialFieldRef.current) return

		const field = (
			initialFieldRef.current === 'prompt' ? promptRef : answerRef
		).current
		if (!field) return

		field.focus()
		field.setSelectionRange(field.value.length, field.value.length)
	}, [])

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
				stopEditingOnEscape={stopEditingOnEscape}
				onCommit={prompt.flush}
				onChange={prompt.onChange}
				value={prompt.value}
				xstyle={promptXstyle}
			/>
			<div
				aria-hidden={!isAnswerShown || undefined}
				inert={!isAnswerShown || undefined}
				{...stylex.props(
					answerBoxXstyle,
					!isAnswerShown && styles.hidden,
				)}
			>
				<Textarea
					aria-label='Card answer'
					placeholder='Answer'
					ref={answerRef}
					stopEditingOnEscape={stopEditingOnEscape}
					onCommit={answer.flush}
					onChange={answer.onChange}
					value={answer.value}
					xstyle={answerXstyle}
				/>
			</div>
		</>
	)
}
