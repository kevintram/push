import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useQuery } from '@tanstack/react-query'
import { type RefObject, useRef, useState } from 'react'

import {
	Button,
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, fontWeights, radii, spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

import { repQueries } from '../api/repQueries'
import type { Card } from '../types/rep.types'
import { RepCount } from './RepCount'
import { RepDialog } from './RepDialog'
import { RepTimeline } from './RepTimeline'

const styles = stylex.create({
	trigger: {
		borderRadius: radii.s6,
		paddingInline: spacing.s6,
	},
	popup: {
		paddingBlock: spacing.s8,
		paddingInline: spacing.s6,

		boxSizing: 'border-box',
		// Grows for long dates and intervals.
		inlineSize: 'max-content',
		maxInlineSize: 'var(--available-width)',
		minInlineSize: '300px',
	},
	title: {
		margin: 0,
		paddingInline: spacing.s8,

		color: colorsSemantic.textPrimary,
		fontSize: fontSizes.sm,
		fontWeight: fontWeights.semibold,
	},
})

// In px for the positioner. Matches `layout.rowBleed`, so the popover lines up
// with the card's highlight.
const ROW_BLEED = 8

type RepsPopoverProps = {
	card: Card
	today: DateString
	/** What the popover opens under. */
	anchor: RefObject<HTMLElement | null>
	/** The side of the anchor the popover lines up with. */
	align: 'start' | 'end'
}

/** A card's rep count, which opens its reps. For a card that has some. */
export function RepsPopover({ card, today, anchor, align }: RepsPopoverProps) {
	const [isOpen, setIsOpen] = useState(false)
	const triggerRef = useRef<HTMLButtonElement>(null)
	const [openRepId, setOpenRepId] = useState<Id<'reps'> | null>(null)
	const { data: reps } = useQuery({
		...repQueries.listByCard(card._id),
		enabled: isOpen,
	})

	return (
		<>
			<Popover open={isOpen} onOpenChange={setIsOpen}>
				<PopoverTrigger
					render={
						<Button
							active={isOpen || openRepId !== null}
							ref={triggerRef}
							size='micro'
							variant='ghost'
							xstyle={styles.trigger}
						/>
					}
				>
					<RepCount count={card.repCount} />
				</PopoverTrigger>
				<PopoverContent
					align={align}
					alignOffset={-ROW_BLEED}
					anchor={anchor}
					sideOffset={8}
					xstyle={styles.popup}
				>
					<PopoverTitle {...stylex.props(styles.title)}>
						Reps
					</PopoverTitle>
					{reps ? (
						<RepTimeline
							reps={reps}
							today={today}
							onOpenRep={repId => {
								setIsOpen(false)
								setOpenRepId(repId)
							}}
						/>
					) : null}
				</PopoverContent>
			</Popover>
			{/* Outside the popover, which closes as the dialog opens. */}
			<RepDialog
				cardId={card._id}
				// The card's name links to the card, which takes focus itself.
				// Deleting the last rep removes the trigger, so the row's next
				// button takes its focus.
				finalFocus={() =>
					document.activeElement?.matches('[data-card-id]')
						? false
						: (triggerRef.current ??
							anchor.current?.querySelector('button') ??
							null)
				}
				repId={openRepId}
				onRepIdChange={setOpenRepId}
			/>
		</>
	)
}
