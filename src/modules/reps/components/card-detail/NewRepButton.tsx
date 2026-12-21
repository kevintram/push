import type * as stylex from '@stylexjs/stylex'
import { SquarePen } from 'lucide-react'

import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from '~/components/ui'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { iconSizes } from '~/styles/tokens.stylex'

import { useRepComposerState } from '../repComposerContext'

type NewRepButtonProps = {
	xstyle?: stylex.StyleXStyles
}

export function NewRepButton({ xstyle }: NewRepButtonProps) {
	const { dock, setDockState } = useRepComposerState()
	// Steps back while the docked composer is showing, since a click then
	// minimizes it rather than starting a rep.
	const isOpen = dock.state === 'open'

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						aria-expanded={isOpen}
						onClick={() =>
							setDockState(isOpen ? 'minimized' : 'open')
						}
						shape='round'
						size='small'
						variant={isOpen ? 'secondary' : 'primary'}
						xstyle={xstyle}
					>
						<SquarePen aria-hidden='true' size={iconSizes.sm} />
						New rep
					</Button>
				}
			/>
			<TooltipContent>
				New rep
				<ShortcutKeys hotkey={appHotkeys.newRep} />
			</TooltipContent>
		</Tooltip>
	)
}
