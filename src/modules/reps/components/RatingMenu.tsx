import * as stylex from '@stylexjs/stylex'
import { useHotkeys } from '@tanstack/react-hotkeys'
import { useState } from 'react'

import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from '~/components/ui'
import { hotkeyItemProps } from '~/modules/shortcuts/hotkeyItemProps'

import type { Rating } from '../types/rep.types'
import { RatingIcon } from './RatingIcon'
import { getRating, ratingChoices, unrated } from './repRatings'

const styles = stylex.create({
	// Wide enough to set the keys apart from the labels.
	choices: { inlineSize: '192px' },
})

type RatingMenuProps = {
	/** The trigger's content. */
	children: React.ReactNode
	disabled?: boolean
	onSetRating: (rating: Rating) => void
	rating: Rating | undefined
	/** The trigger element, which receives `children`. */
	trigger: React.ReactElement
}

/**
 * Every rating choice as a menu. While the menu is open, each choice's key
 * picks it, like a click.
 */
export function RatingMenu({
	children,
	disabled = false,
	onSetRating,
	rating,
	trigger,
}: RatingMenuProps) {
	const [isOpen, setIsOpen] = useState(false)
	// State, not a ref, so the keys register once the menu mounts.
	const [menu, setMenu] = useState<HTMLDivElement | null>(null)

	const pick = (next: Rating) => {
		if (next !== rating) onSetRating(next)
		setIsOpen(false)
	}

	// The keys belong to the open menu, so they register nothing while it's
	// closed.
	useHotkeys(
		ratingChoices.map(choice => ({
			hotkey: choice.hotkey,
			callback: () => pick(choice.value),
		})),
		{ target: menu },
	)

	return (
		<DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
			<DropdownMenuTrigger
				aria-label={(getRating(rating) ?? unrated).label}
				disabled={disabled}
				render={trigger}
			>
				{children}
			</DropdownMenuTrigger>
			<DropdownMenuContent ref={setMenu}>
				<DropdownMenuRadioGroup
					{...stylex.props(styles.choices)}
					// An unrated review matches no choice, so none is checked.
					value={rating ?? ''}
					onValueChange={next => pick(next as Rating)}
				>
					{ratingChoices.map(({ value, label, hotkey }) => (
						<DropdownMenuRadioItem
							key={value}
							closeOnClick
							value={value}
							prefix={<RatingIcon rating={value} />}
							{...hotkeyItemProps(hotkey)}
						>
							{label}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
