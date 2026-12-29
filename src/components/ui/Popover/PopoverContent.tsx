import { Popover } from '@base-ui/react/popover'
import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'

import { PopoverPopup, type PopoverPopupProps } from './PopoverPopup'

// Matches the dialogs' overlay.
const styles = stylex.create({
	backdrop: {
		inset: 0,
		position: 'fixed',
		zIndex: 50,

		backdropFilter: 'blur(2px)',
		backgroundColor: colorsSemantic.surfaceBackdrop,
		opacity: {
			default: 1,
			':is([data-starting-style], [data-ending-style])': 0,
		},
		transitionDuration: {
			default: '120ms',
			'@media (prefers-reduced-motion: reduce)': '0ms',
		},
		transitionProperty: 'opacity',
		transitionTimingFunction: 'ease-out',
	},
})

export type PopoverContentProps = PopoverPopupProps

export function PopoverContent(props: PopoverContentProps) {
	return (
		<Popover.Portal>
			{props.sheet ? (
				<Popover.Backdrop {...stylex.props(styles.backdrop)} />
			) : null}
			<PopoverPopup {...props} />
		</Popover.Portal>
	)
}
