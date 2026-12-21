import * as stylex from '@stylexjs/stylex'
import { type ReactNode, useId, useState } from 'react'

import { Dialog, DialogContent } from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { radii, spacing } from '~/styles/tokens.stylex'

import { RepComposer } from './RepComposer'
import { RepComposerWindowHeader } from './RepComposerWindowHeader'

const styles = stylex.create({
	popup: {
		padding: spacing.s8,
		gap: spacing.s8,
		backgroundColor: colorsSemantic.surfaceRaised,
		blockSize: '88dvh',
		display: 'flex',
		flexDirection: 'column',
		maxInlineSize: '820px',
	},
	body: {
		padding: spacing.s12,
		borderRadius: radii.s10,
		backgroundColor: colorsSemantic.surfacePrimary,
		flexBasis: 0,
		flexGrow: 1,
		minBlockSize: 0,
	},
})

type RepComposerDialogProps = {
	/** Returns to the docked window. Escape and outside clicks also collapse. */
	onCollapse: () => void
	onClose: () => void
	onMinimize: () => void
	/** Dialogs that must stack above this one, such as a discard prompt. */
	children?: ReactNode
}

export function RepComposerDialog({
	onCollapse,
	onClose,
	onMinimize,
	children,
}: RepComposerDialogProps) {
	const titleId = useId()
	// State, not a ref, so the composer's keys register once the popup mounts.
	const [popup, setPopup] = useState<HTMLDivElement | null>(null)

	return (
		<Dialog
			open
			onOpenChange={nextOpen => {
				if (!nextOpen) onCollapse()
			}}
		>
			<DialogContent
				aria-labelledby={titleId}
				ref={setPopup}
				showCloseButton={false}
				xstyle={styles.popup}
			>
				<RepComposerWindowHeader
					isExpanded
					onClose={onClose}
					onMinimize={onMinimize}
					onToggleExpanded={onCollapse}
					titleId={titleId}
				/>
				<div {...stylex.props(styles.body)}>
					<RepComposer autoFocus='description' hotkeyTarget={popup} />
				</div>
				{children}
			</DialogContent>
		</Dialog>
	)
}
