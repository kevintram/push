import * as stylex from '@stylexjs/stylex'
import { useHotkeys } from '@tanstack/react-hotkeys'
import { ChevronDown, ChevronUp } from 'lucide-react'

import { Button } from '~/components/ui'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { ariaKeyShortcuts } from '~/modules/shortcuts/ariaKeyShortcuts'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { iconSizes, spacing } from '~/styles/tokens.stylex'

const styles = stylex.create({
	// Outside the dialog, at its top left.
	beside: {
		insetBlockStart: 0,
		insetInlineEnd: `calc(100% + ${spacing.s8})`,
		position: 'absolute',

		display: 'flex',
		flexDirection: 'column',
		// There is no width left of the dialog to size it by.
		inlineSize: 'max-content',
		rowGap: spacing.s8,
	},
	header: {
		columnGap: spacing.s4,
		display: 'flex',
		flexShrink: 0,
	},
	besideButton: {
		paddingInline: spacing.s12,
		columnGap: spacing.s4,

		// Outline buttons are see-through, which gets lost on the dimmed page
		// behind the dialog, so these are solid.
		borderColor: colorsSemantic.borderPrimary,
		backgroundColor: {
			default: colorsSemantic.surfacePrimary,
			':hover': colorsSemantic.surfaceSecondary,
			':active': colorsSemantic.surfaceTertiary,
		},
	},
	besideButtonDisabled: { backgroundColor: colorsSemantic.surfacePrimary },
})

type RepStepButtonsProps = {
	/** Steps to the card's next newer rep; omit on the newest. */
	onNewer?: () => void
	/** Steps to the card's next older rep; omit on the oldest. */
	onOlder?: () => void
	/** Where K and J work, so they stay quiet in menus above the dialog. */
	hotkeyTarget: HTMLElement | null
	/** `beside` the dialog where there is room, or in its `header`. */
	placement: 'beside' | 'header'
}

/** Moves the rep dialog through its card's reps, newest at the top. */
export function RepStepButtons({
	onNewer,
	onOlder,
	hotkeyTarget,
	placement,
}: RepStepButtonsProps) {
	const isBeside = placement === 'beside'
	const steps = [
		{
			hotkey: appHotkeys.newerRep,
			Icon: ChevronUp,
			label: 'Newer rep',
			onStep: onNewer,
		},
		{
			hotkey: appHotkeys.olderRep,
			Icon: ChevronDown,
			label: 'Older rep',
			onStep: onOlder,
		},
	]

	useHotkeys(
		steps.map(({ hotkey, onStep }) => ({
			hotkey,
			callback: () => onStep?.(),
		})),
		{ target: hotkeyTarget },
	)

	return (
		<div {...stylex.props(isBeside ? styles.beside : styles.header)}>
			{steps.map(({ hotkey, Icon, label, onStep }) => (
				<Button
					key={label}
					aria-keyshortcuts={ariaKeyShortcuts(hotkey)}
					aria-label={label}
					disabled={!onStep}
					// Keeps focus in the dialog, and so its keys working, when
					// a click reaches the last rep.
					focusableWhenDisabled
					onClick={onStep}
					iconOnly={!isBeside}
					shape='round'
					size={isBeside ? 'large' : 'small'}
					variant={isBeside ? 'outline' : 'ghost'}
					xstyle={
						isBeside && [
							styles.besideButton,
							!onStep && styles.besideButtonDisabled,
						]
					}
				>
					<Icon aria-hidden='true' size={iconSizes.sm} />
					{isBeside && <ShortcutKeys aria-hidden hotkey={hotkey} />}
				</Button>
			))}
		</div>
	)
}
