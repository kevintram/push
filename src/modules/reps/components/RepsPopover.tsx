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
import { useMediaQuery } from '~/hooks/useMediaQuery'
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
		inlineSize: '380px',
		maxInlineSize: 'var(--available-width)',
	},
	header: {
		paddingInline: spacing.s8,
		alignItems: 'center',
		display: 'flex',
		justifyContent: 'space-between',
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
	list: { marginBlockStart: spacing.s4 },
	sheetList: { maxBlockSize: '282px' },
})

// In px for the positioner. Matches `layout.rowBleed`, so the popover lines up
// with the card's highlight.
const ROW_BLEED = 8

// Below `breakpoints.tablet`, where the reps open as a bottom sheet.
const NARROW_VIEWPORT = '(width < 768px)'

type RepsPopoverProps = {
	card: Card
	today: DateString
	/** What the popover opens under. */
	anchor: ComponentProps<typeof PopoverContent>['anchor']
	/** The side of the anchor the popover lines up with. */
	align: 'start' | 'end'
}

/** A card's rep count, which opens its reps and a form to add one. */
export function RepsPopover({ card, today, anchor, align }: RepsPopoverProps) {
	const [isOpen, setIsOpen] = useState(false)
	const isNarrow = useMediaQuery(NARROW_VIEWPORT)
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
				modal={isNarrow}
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
					align={align}
					alignOffset={-ROW_BLEED}
					anchor={anchor}
					sheet={isNarrow}
					sideOffset={8}
					xstyle={styles.popup}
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
									variant='popover'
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
									xstyle={[
										styles.list,
										isNarrow && styles.sheetList,
									]}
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
				onRepIdChange={setOpenRepId}
			/>
		</>
	)
}
