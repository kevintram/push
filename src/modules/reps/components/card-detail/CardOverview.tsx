import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

import { Textarea } from '~/components/ui'
import { useToday } from '~/hooks/useToday'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { scrollFade } from '~/styles/scrollFade'
import { fontSizes, fontWeights, layout, spacing } from '~/styles/tokens.stylex'

import { cardQueries } from '../../api/cardQueries'
import { useHideMode } from '../../hide-mode/useHideMode'
import { useCardField } from '../../hooks/useCardField'
import { deriveCardSrsState } from '../../utils/cardSrs'
import { takePromptFocus } from '../../utils/newCardFocus'
import { CardMetadata } from '../CardMetadata'
import { Hideable } from '../Hideable'

const styles = stylex.create({
	layout: {
		gap: spacing.s16,
		overflow: 'hidden',
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		minHeight: 0,
		minWidth: 0,
		width: '100%',
	},
	main: {
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		justifyContent: 'center',
		minHeight: 0,
		minWidth: 0,
		overflowY: 'auto',
	},
	content: {
		gap: spacing.s24,
		display: 'flex',
		flexDirection: 'column',
		flexShrink: 1,
		marginBlockStart: spacing.s24,
		maxWidth: layout.contentColumnMaxWidth,
		minWidth: 0,
		width: '100%',
	},
	primary: {
		fontSize: fontSizes.xl,
		fontWeight: fontWeights.bold,
	},
	answer: { fontSize: fontSizes.md },
	footer: { gap: spacing.s12, alignItems: 'center', display: 'flex' },
})

type CardOverviewProps = {
	cardId: Id<'cards'>
}

export function CardOverview({ cardId }: CardOverviewProps) {
	// TODO(2): Review surfaces already have the full live card, but this ID-only
	// API opens another detail subscription for every card visited. Accept supplied
	// card data and shorten card-detail query GC so large queues do not retain
	// redundant Convex subscriptions.
	const { data: card } = useSuspenseQuery(cardQueries.detail(cardId))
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
	const answerRevealed = revealed.answer
	const setAnswerRevealed = (answer: boolean) =>
		setRevealed(current => ({ ...current, answer }))
	const today = useToday()
	const promptRef = useRef<HTMLTextAreaElement>(null)

	useEffect(() => {
		if (takePromptFocus(cardId)) promptRef.current?.focus()
	}, [cardId])

	const isAnswerShown = hideMode === 'off' || answerRevealed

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
	const srsState = deriveCardSrsState(card, today)

	return (
		<div {...stylex.props(styles.layout)}>
			<div {...stylex.props(styles.main, scrollFade.y)}>
				<div {...stylex.props(styles.content)}>
					<Textarea
						aria-label='Card prompt'
						placeholder='Prompt'
						ref={promptRef}
						onCommit={prompt.flush}
						onChange={prompt.onChange}
						value={prompt.value}
						xstyle={styles.primary}
					/>
					<Hideable
						revealed={isAnswerShown}
						onRevealedChange={setAnswerRevealed}
						revealHotkey={appHotkeys.reveal}
					>
						<Textarea
							aria-label='Card answer'
							placeholder='Answer'
							onCommit={answer.flush}
							onChange={answer.onChange}
							value={answer.value}
							xstyle={styles.answer}
						/>
					</Hideable>
					<div {...stylex.props(styles.footer)}>
						<CardMetadata {...srsState} today={today} />
					</div>
				</div>
			</div>
		</div>
	)
}
