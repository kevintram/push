import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { PanelLeft } from 'lucide-react'
import type { Ref } from 'react'

import { SidebarItem } from '~/components/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui'
import { CollectionsNavigation } from '~/modules/collections/components/collections-navigation/CollectionsNavigation'
import { collectionsNavigationVars } from '~/modules/collections/components/collections-navigation/collectionsNavigation.stylex'
import { ReviewNavigation } from '~/modules/reps/components/review-navigation/ReviewNavigation'
import { SearchDialog } from '~/modules/search/components/SearchDialog'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import {
	fontSizes,
	fontWeights,
	layout,
	radii,
	spacing,
} from '~/styles/tokens.stylex'

import { ProfilePopover } from './ProfilePopover'

const styles = stylex.create({
	// Matches the gap AppShell leaves around the page surface.
	container: {
		padding: layout.appShellInset,
		// Lets the collection scrollbar reach through the end padding.
		[collectionsNavigationVars.edgeInset]: layout.appShellInset,
		// Separates the header and each section.
		gap: spacing.s12,
		blockSize: '100%',
		display: 'flex',
		flexDirection: 'column',
	},
	width: (width: number) => ({
		inlineSize: `${width}px`,
	}),
	brandRow: {
		alignItems: 'center',
		display: 'flex',
		paddingBlockStart: layout.topBarInset,
	},
	brand: {
		paddingBlock: spacing.s2,
		paddingInline: spacing.s8,

		borderRadius: radii.s10,
		textDecoration: 'none',
		alignItems: 'center',
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
			':active': colorsSemantic.textInteractiveActive,
		},
		display: 'flex',
		fontSize: fontSizes.lg,
		fontWeight: fontWeights.semibold,
		// Pulled back by its padding, which only the focus ring shows.
		marginInlineStart: `calc(${spacing.s2} - ${spacing.s8})`,
	},
	actions: {
		display: 'flex',
		marginInlineStart: 'auto',
	},
	collections: {
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		minBlockSize: 0,
	},
})

type ExpandedAppSidebarProps = {
	navId: string
	onToggle: () => void
	toggleRef: Ref<HTMLButtonElement>
	width: number
}

export function ExpandedAppSidebar({
	navId,
	onToggle,
	toggleRef,
	width,
}: ExpandedAppSidebarProps) {
	return (
		<div {...stylex.props(styles.container, styles.width(width))}>
			<div {...stylex.props(styles.brandRow)}>
				<Tooltip>
					<TooltipTrigger
						render={
							<SidebarItem
								aria-label='Collapse sidebar'
								aria-expanded
								aria-controls={navId}
								icon={PanelLeft}
								iconOnly
								onClick={onToggle}
								ref={toggleRef}
							/>
						}
					/>
					<TooltipContent side='bottom'>
						Collapse sidebar
						<ShortcutKeys hotkey={appHotkeys.toggleSidebar} />
					</TooltipContent>
				</Tooltip>
				<Link
					to='/review'
					{...stylex.props(styles.brand, focusRing.inside)}
				>
					Push
				</Link>
				<div {...stylex.props(styles.actions)}>
					<SearchDialog />
				</div>
			</div>
			<ReviewNavigation />
			<div {...stylex.props(styles.collections)}>
				<CollectionsNavigation />
			</div>
			<ProfilePopover />
		</div>
	)
}
