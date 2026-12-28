import * as stylex from '@stylexjs/stylex'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { type ComponentProps, useState } from 'react'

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

/** A card's rep count, which opens its reps. */
export function RepsPopover({ card, today, anchor }: RepsPopoverProps) {
	const [isOpen, setIsOpen] = useState(false)
	const { data: reps = [] } = useQuery({
		...repQueries.listByCard(card._id),
		enabled: isOpen,
	})

	return (
		<Popover open={isOpen} onOpenChange={setIsOpen}>
			<PopoverTrigger
				render={
					<Button
						active={isOpen}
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
				sideOffset={8}
				xstyle={styles.popup}
			>
				<header {...stylex.props(styles.header)}>
					<PopoverTitle {...stylex.props(styles.title)}>
						Reps
					</PopoverTitle>
					<Button
						aria-label='New rep'
						iconOnly
						size='micro'
						variant='ghost'
					>
						<Plus aria-hidden='true' size={iconSizes.sm} />
					</Button>
				</header>
				{reps.length > 0 ? (
					<RepTimeline
						reps={reps}
						today={today}
						xstyle={styles.list}
					/>
				) : null}
			</PopoverContent>
		</Popover>
	)
}
