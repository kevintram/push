import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, Plus } from 'lucide-react'
import { type ComponentProps, useRef, useState } from 'react'

import {
	Button,
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	fontWeights,
	iconSizes,
	radii,
	spacing,
} from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

import { repQueries } from '../api/repQueries'
import type { Card } from '../types/rep.types'
import { RepCount } from './RepCount'
import { RepEditor } from './RepEditor'
import { RepForm } from './RepForm'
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
	// Fixed, so a long guess wraps and the rating tray has room for all four.
	formPopup: { inlineSize: '380px' },
	header: {
		paddingInline: spacing.s8,
		alignItems: 'center',
		display: 'flex',
		justifyContent: 'space-between',
		// Keeps the button clickable where the list reaches under it.
		position: 'relative',
		zIndex: 1,
	},
	title: {
		margin: 0,

		color: colorsSemantic.textPrimary,
		fontSize: fontSizes.sm,
		fontWeight: fontWeights.semibold,
	},
	formHeader: {
		columnGap: spacing.s4,
		justifyContent: 'start',
		paddingInlineStart: 0,
	},
	form: {
		paddingInline: spacing.s2,
		marginBlockStart: spacing.s8,
	},
	// Pulls the list's top padding, where the line to today is drawn, up under the
	// header.
	list: { marginBlockStart: `calc(${spacing.s4} * -1)` },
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

/** A card's rep count, which opens its reps and a form to add one. */
export function RepsPopover({ card, today, anchor }: RepsPopoverProps) {
	const [isOpen, setIsOpen] = useState(false)
	const triggerRef = useRef<HTMLButtonElement>(null)
	const [openRepId, setOpenRepId] = useState<Id<'reps'> | null>(null)
	const [isCreating, setIsCreating] = useState(false)
	// State, not a ref, so the form's keys register once the popup mounts.
	const [popup, setPopup] = useState<HTMLDivElement | null>(null)
	const { data: reps = [] } = useQuery({
		...repQueries.listByCard(card._id),
		enabled: isOpen,
	})

	return (
		<>
			<Popover
				open={isOpen}
				onOpenChange={(open, details) => {
					// Escape steps back to the list before it closes the popover.
					if (isCreating && details.reason === 'escape-key') {
						details.cancel()
						setIsCreating(false)
						return
					}
					setIsOpen(open)
					if (open) setIsCreating(false)
				}}
			>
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
					ref={setPopup}
					align='end'
					alignOffset={-ROW_BLEED}
					anchor={anchor}
					sideOffset={8}
					xstyle={[styles.popup, isCreating && styles.formPopup]}
				>
					{isCreating ? (
						<>
							<header
								{...stylex.props(
									styles.header,
									styles.formHeader,
								)}
							>
								<Button
									aria-label='Back to reps'
									iconOnly
									onClick={() => setIsCreating(false)}
									size='micro'
									variant='ghost'
								>
									<ChevronLeft
										aria-hidden='true'
										size={iconSizes.sm}
									/>
								</Button>
								<PopoverTitle {...stylex.props(styles.title)}>
									New rep
								</PopoverTitle>
							</header>
							<div {...stylex.props(styles.form)}>
								<RepForm
									cardId={card._id}
									hotkeyTarget={popup}
									onCreated={() => setIsCreating(false)}
								/>
							</div>
						</>
					) : (
						<>
							<header {...stylex.props(styles.header)}>
								<PopoverTitle {...stylex.props(styles.title)}>
									Reps
								</PopoverTitle>
								<Button
									aria-label='New rep'
									// Takes focus back from the form, which
									// unmounts with it.
									autoFocus
									iconOnly
									onClick={() => setIsCreating(true)}
									size='micro'
									variant='ghost'
								>
									<Plus
										aria-hidden='true'
										size={iconSizes.sm}
									/>
								</Button>
							</header>
							{reps.length > 0 ? (
								<RepTimeline
									reps={reps}
									today={today}
									onOpenRep={repId => {
										setIsOpen(false)
										setOpenRepId(repId)
									}}
									xstyle={styles.list}
								/>
							) : null}
						</>
					)}
				</PopoverContent>
			</Popover>
			{/* Outside the popover, which closes as the dialog opens. */}
			<RepEditor
				cardId={card._id}
				finalFocus={triggerRef}
				repId={openRepId}
				onClose={() => setOpenRepId(null)}
			/>
		</>
	)
}
