import { useClerk, useUser } from '@clerk/react'
import * as stylex from '@stylexjs/stylex'
import { ChevronsUpDown, LogOut, User } from 'lucide-react'
import { useState } from 'react'

import { SidebarItem } from '~/components/sidebar'
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
	Separator,
	toastError,
} from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	fontWeights,
	graphicSizes,
	radii,
	spacing,
} from '~/styles/tokens.stylex'

const styles = stylex.create({
	trigger: {
		inlineSize: '100%',
	},
	triggerLabel: {
		overflow: 'hidden',
		flexGrow: 1,
		minInlineSize: 0,
		textAlign: 'start',
		textOverflow: 'ellipsis',
		whiteSpace: 'nowrap',
	},
	chevrons: {
		color: colorsSemantic.textTertiary,
		flexShrink: 0,
	},
	popup: {
		padding: spacing.xs,
		inlineSize: '280px',
	},
	account: {
		padding: spacing.sm,
		gap: spacing.sm,
		alignItems: 'center',
		display: 'flex',
	},
	// The account block's icon: a person on a neutral disc.
	disc: {
		borderRadius: radii.full,
		alignItems: 'center',
		backgroundColor: colorsSemantic.surfaceTertiary,
		blockSize: graphicSizes.md,
		color: colorsSemantic.textSecondary,
		display: 'flex',
		flexShrink: 0,
		inlineSize: graphicSizes.md,
		justifyContent: 'center',
	},
	email: {
		overflow: 'hidden',
		fontSize: fontSizes.sm,
		fontWeight: fontWeights.medium,
		minBlockSize: '20px',
		minInlineSize: 0,
		textOverflow: 'ellipsis',
		whiteSpace: 'nowrap',
	},
	separator: {
		marginBlock: spacing.xs,
	},
	// As wide as the disc, so the two icons share a column.
	signOutIcon: {
		display: 'flex',
		flexShrink: 0,
		inlineSize: graphicSizes.md,
		justifyContent: 'center',
	},
	signOut: {
		borderRadius: radii.xs,
		borderWidth: 0,
		gap: spacing.sm,
		paddingBlock: spacing.sm,
		paddingInline: spacing.sm,
		alignItems: 'center',
		backgroundColor: {
			default: 'transparent',
			':focus-visible': colorsSemantic.surfaceTransparentHover,
			':hover': colorsSemantic.surfaceTransparentHover,
		},
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
		},
		cursor: 'default',
		display: 'flex',
		fontFamily: 'inherit',
		fontSize: fontSizes.sm,
		inlineSize: '100%',
		outlineColor: {
			default: colorsSemantic.surfaceTransparent,
			':focus-visible': colorsSemantic.borderFocus,
		},
		outlineOffset: '-2px',
		outlineStyle: 'solid',
		outlineWidth: '2px',
		textAlign: 'start',
	},
})

type ProfilePopoverProps = {
	/** Opens from the collapsed rail's icon instead of the full row. */
	collapsed?: boolean
}

export function ProfilePopover({ collapsed = false }: ProfilePopoverProps) {
	const { signOut } = useClerk()
	const { user } = useUser()
	const [isSigningOut, setIsSigningOut] = useState(false)
	// Anchor to an unscaled wrapper so SidebarItem's :active scale(0.97)
	// stays on the button without shifting the popover's alignment.
	const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
	const email = user?.primaryEmailAddress?.emailAddress

	const handleSignOut = () => {
		if (isSigningOut) return
		setIsSigningOut(true)
		void signOut({ redirectUrl: '/' })
			.catch(error => toastError('Failed to sign out', error))
			.finally(() => setIsSigningOut(false))
	}

	return (
		<Popover>
			<div ref={setAnchor}>
				<PopoverTrigger
					render={
						collapsed ? (
							<SidebarItem
								aria-label='Profile'
								icon={User}
								iconOnly
							/>
						) : (
							<SidebarItem icon={User} xstyle={styles.trigger}>
								<span {...stylex.props(styles.triggerLabel)}>
									{email ?? 'Profile'}
								</span>
								<ChevronsUpDown
									aria-hidden='true'
									size={14}
									strokeWidth={2}
									{...stylex.props(styles.chevrons)}
								/>
							</SidebarItem>
						)
					}
				/>
			</div>
			<PopoverContent
				anchor={anchor}
				side='top'
				align='start'
				sideOffset={8}
				xstyle={styles.popup}
			>
				<div {...stylex.props(styles.account)}>
					<span aria-hidden='true' {...stylex.props(styles.disc)}>
						<User size={16} strokeWidth={2} />
					</span>
					<span {...stylex.props(styles.email)}>{email}</span>
				</div>
				<Separator xstyle={styles.separator} />
				<button
					type='button'
					disabled={isSigningOut}
					onClick={handleSignOut}
					{...stylex.props(styles.signOut)}
				>
					<span
						aria-hidden='true'
						{...stylex.props(styles.signOutIcon)}
					>
						<LogOut size={16} strokeWidth={2} />
					</span>
					Sign out
				</button>
			</PopoverContent>
		</Popover>
	)
}
