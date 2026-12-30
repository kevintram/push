import * as stylex from '@stylexjs/stylex'
import { DateTime } from 'luxon'
import { useState } from 'react'

import {
	Button,
	Calendar,
	Popover,
	PopoverContent,
	PopoverTrigger,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from '~/components/ui'
import { useToday } from '~/hooks/useToday'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'
import { formatAbsoluteDate, formatShortDate, parseDate } from '~/utils/date'

const styles = stylex.create({
	// Pulled out by its padding, so the date lines up with the text around it.
	trigger: {
		marginInline: `calc(${spacing.s8} * -1)`,
		paddingInline: spacing.s8,
		color: colorsSemantic.textPrimary,
		fontSize: fontSizes.sm,
	},
})

type RepDatePickerProps = {
	/** The rep's completion day. */
	date: DateString
	onDateChange: (date: DateString) => void
}

/** Picks the day a rep was completed, today or earlier. */
export function RepDatePicker({ date, onDateChange }: RepDatePickerProps) {
	const [isOpen, setIsOpen] = useState(false)
	const today = useToday()
	const label = formatShortDate(date, today)
	// react-day-picker uses native Date, so convert at this library boundary.
	const selectedDate = parseDate(date).toJSDate()

	const selectDate = (selected: Date | undefined) => {
		if (!selected) return
		onDateChange(DateTime.fromJSDate(selected).toISODate() as DateString)
		setIsOpen(false)
	}

	return (
		<Popover onOpenChange={setIsOpen} open={isOpen}>
			<Tooltip>
				<TooltipTrigger
					render={
						<PopoverTrigger
							render={
								<Button
									aria-label={`Change rep date, ${label}`}
									shape='round'
									size='micro'
									variant='ghost'
									xstyle={styles.trigger}
								>
									{label}
								</Button>
							}
						/>
					}
				/>
				<TooltipContent>{formatAbsoluteDate(date)}</TooltipContent>
			</Tooltip>
			<PopoverContent align='center'>
				<Calendar
					defaultMonth={selectedDate}
					disabled={{ after: parseDate(today).toJSDate() }}
					mode='single'
					onSelect={selectDate}
					selected={selectedDate}
				/>
			</PopoverContent>
		</Popover>
	)
}
