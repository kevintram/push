import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useQuery } from '@tanstack/react-query'
import { type ComponentProps, useRef, useState } from 'react'

import {
	Button,
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from '~/components/ui'
import { NARROW_VIEWPORT, useMediaQuery } from '~/hooks/useMediaQuery'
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
	sheetList: { maxBlockSize: '282px' },
	empty: {
		margin: 0,
		paddingBlock: spacing.s4,
		paddingInline: spacing.s8,

		color: colorsSemantic.textSecondary,
		fontSize: fontSizes.sm,
	},
})

// In px for the positioner. Matches `layout.rowBleed`, so the popover ends where
// the card's highlight does.
const ROW_BLEED = 8

type RepsPopoverProps = {
	card: Card
	today: DateString
	/** What the popover opens under, lined up with its end. */
	anchor: ComponentProps<typeof PopoverContent>['anchor']
}

/** A card's rep count, which opens its reps. */
export function RepsPopover({ card, today, anchor }: RepsPopoverProps) {
	const [isOpen, setIsOpen] = useState(false)
	// Where the reps open as a bottom sheet.
	const isNarrow = useMediaQuery(NARROW_VIEWPORT)
	const triggerRef = useRef<HTMLButtonElement>(null)
	const [openRepId, setOpenRepId] = useState<Id<'reps'> | null>(null)
	const { data: reps } = useQuery({
		...repQueries.listByCard(card._id),
		enabled: isOpen,
	})

	return (
		<>
			<Popover modal={isNarrow} open={isOpen} onOpenChange={setIsOpen}>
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
					align='end'
					alignOffset={-ROW_BLEED}
					anchor={anchor}
					sheet={isNarrow}
					sideOffset={8}
					xstyle={styles.popup}
				>
					<PopoverTitle {...stylex.props(styles.title)}>
						Reps
					</PopoverTitle>
					{reps && reps.length > 0 ? (
						<RepTimeline
							reps={reps}
							today={today}
							onOpenRep={repId => {
								setIsOpen(false)
								setOpenRepId(repId)
							}}
							xstyle={isNarrow && styles.sheetList}
						/>
					) : null}
					{reps?.length === 0 ? (
						<p {...stylex.props(styles.empty)}>No reps yet</p>
					) : null}
				</PopoverContent>
			</Popover>
			{/* Outside the popover, which closes as the dialog opens. */}
			<RepDialog
				cardId={card._id}
				finalFocus={triggerRef}
				repId={openRepId}
				onRepIdChange={setOpenRepId}
			/>
		</>
	)
}
