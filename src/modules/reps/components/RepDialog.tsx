import type { Id } from '@convex/_generated/dataModel'
import * as stylex from '@stylexjs/stylex'
import { useQuery } from '@tanstack/react-query'
import { Ellipsis, Maximize2, Minimize2, Trash2, X } from 'lucide-react'
import { type ComponentProps, useEffect, useState } from 'react'

import {
	Button,
	DialogClose,
	DialogContent,
	DialogTitle,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
	Textarea,
} from '~/components/ui'
import { useMediaQuery } from '~/hooks/useMediaQuery'
import { collectionQueries } from '~/modules/collections/api/collectionQueries'
import { cardQueries } from '~/modules/reps/api/cardQueries'
import { a11y } from '~/styles/a11y'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { scrollFade } from '~/styles/scrollFade'
import { scrollFadeVars } from '~/styles/scrollFade.stylex'
import {
	breakpoints,
	fontSizes,
	fontWeights,
	iconSizes,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

import type { useRepGuess } from '../hooks/useRepGuess'
import type { Rating, Rep } from '../types/rep.types'
import { RatingButtons } from './RatingButtons'
import { RepDatePicker } from './RepDatePicker'
import { RepDialogBreadcrumbs } from './RepDialogBreadcrumbs'
import { RepStepButtons } from './RepStepButtons'
import { RepStrength } from './RepStrength'

const styles = stylex.create({
	viewport: {
		alignItems: 'flex-start',
		blockSize: '100dvh',
		display: 'flex',
		justifyContent: 'center',
		paddingBlockEnd: {
			default: 0,
			[breakpoints.tablet]: '13dvh',
		},
		paddingBlockStart: {
			default: 0,
			[breakpoints.tablet]: '13dvh',
		},
		paddingInlineEnd: {
			default: 0,
			[breakpoints.tablet]: spacing.s12,
		},
		paddingInlineStart: {
			default: 0,
			[breakpoints.tablet]: spacing.s12,
		},
		overflowX: 'hidden',
		overflowY: 'hidden',

		transitionDuration: {
			default: '300ms',
			'@media (prefers-reduced-motion: reduce)': '0ms',
		},
		transitionProperty: 'padding-block-start, padding-block-end',
		transitionTimingFunction: 'cubic-bezier(0.43, 0.07, 0.59, 0.94)',
	},
	expandedViewport: {
		paddingBlockEnd: {
			default: 0,
			[breakpoints.tablet]: '6dvh',
		},
		paddingBlockStart: {
			default: 0,
			[breakpoints.tablet]: '6dvh',
		},
	},
	popup: {
		// Fills a phone's screen, with nothing around it.
		borderRadius: {
			default: 0,
			[breakpoints.tablet]: radii.s16,
		},
		borderWidth: {
			default: 0,
			[breakpoints.tablet]: '1px',
		},
		gap: spacing.s8,
		paddingBlock: spacing.s12,
		paddingInline: spacing.s12,
		backgroundColor: colorsSemantic.surfacePrimary,
		display: 'flex',
		flexDirection: 'column',
		inlineSize: '100%',
		maxBlockSize: {
			default: '100%',
			[breakpoints.tablet]: '74dvh',
		},
		maxInlineSize: {
			default: 'none',
			[breakpoints.tablet]: '750px',
		},
		minBlockSize: 0,
		minInlineSize: 0,

		blockSize: {
			default: '100%',
			[breakpoints.tablet]: 'auto',
		},
		transitionDuration: {
			default: '300ms, 220ms, 300ms',
			'@media (prefers-reduced-motion: reduce)': '0ms',
		},
		transitionProperty: 'block-size, max-inline-size, min-block-size',
		transitionTimingFunction: 'cubic-bezier(0.43, 0.07, 0.59, 0.94)',
	},
	expandedPopup: {
		blockSize: {
			default: '100%',
			[breakpoints.tablet]: '88dvh',
		},
		maxBlockSize: {
			default: '100%',
			[breakpoints.tablet]: '88dvh',
		},
		maxInlineSize: {
			default: 'none',
			[breakpoints.tablet]: '820px',
		},
		minBlockSize: {
			default: 0,
			[breakpoints.tablet]: '88dvh',
		},
	},
	header: {
		gap: spacing.s8,
		alignItems: 'center',
		justifyContent: 'space-between',

		display: 'flex',
		flexShrink: 0,
		minInlineSize: 0,
	},
	headerActions: {
		gap: spacing.s4,
		alignItems: 'center',
		display: 'flex',
		flexShrink: 0,
	},
	windowControl: {
		display: {
			default: 'none',
			[breakpoints.tablet]: 'inline-flex',
		},
	},
	// Unclipped, so the ratings' focus rings show; the editor below scrolls
	// on its own.
	body: {
		gap: spacing.s12,
		display: 'flex',
		flexBasis: {
			default: 0,
			[breakpoints.tablet]: 'auto',
		},
		flexDirection: 'column',
		flexGrow: {
			default: 1,
			[breakpoints.tablet]: 0,
		},
		minBlockSize: 0,
	},
	expandedBody: {
		flexBasis: 0,
		flexGrow: 1,
	},
	// Scrolls the guess, whose textarea sizes to its content and never scrolls on
	// its own. Sized by its content so the compact dialog fits it, it shrinks and
	// scrolls once out of room.
	editor: {
		// Room for a focused field's ring, which this scroll area would
		// otherwise clip: its 2px offset plus its 2px width.
		margin: `calc(${spacing.s4} * -1)`,
		padding: spacing.s4,

		display: 'flex',
		flexBasis: 'auto',
		flexDirection: 'column',
		flexGrow: 1,
		minBlockSize: 0,
		scrollPaddingBlockEnd: scrollFadeVars.size,
		scrollPaddingBlockStart: scrollFadeVars.size,
		overflowX: 'hidden',
		overflowY: 'auto',
	},
	guess: {
		borderStyle: 'none',
		flexGrow: 1,
		flexShrink: 0,
		fontSize: fontSizes.md,
		fontWeight: fontWeights.regular,
		lineHeight: lineHeights.body,
		minBlockSize: '96px',
		overflowWrap: 'anywhere',
	},
	footer: {
		alignItems: 'center',
		columnGap: spacing.s8,
		display: 'flex',
		flexShrink: 0,
		justifyContent: 'space-between',
		minBlockSize: spacing.s24,
	},
	footerMetadata: {
		alignItems: 'center',
		columnGap: spacing.s12,
		display: 'flex',
		flexGrow: 1,
		flexShrink: 1,
		flexWrap: 'wrap',
		minInlineSize: 0,
		rowGap: spacing.s4,
	},
	footerActions: {
		flexShrink: 0,
		marginInlineStart: 'auto',
	},
})

// Matches `breakpoints.desktop`, where the expanded dialog leaves room beside it
// for the step buttons.
const DESKTOP_VIEWPORT = '(min-width: 1024px)'

type RepDialogProps = Pick<
	ComponentProps<typeof RepStepButtons>,
	'onNewer' | 'onOlder'
> & {
	/** What takes focus on close. Defaults to what had it on open. */
	finalFocus?: ComponentProps<typeof DialogContent>['finalFocus']
	guessField: ReturnType<typeof useRepGuess>
	isDeleting: boolean
	isOpen: boolean
	/** Closes the dialog, e.g. when a breadcrumb navigates away. */
	onClose: () => void
	/** Deletes the rep right away, without asking. */
	onDelete: () => void
	onSetDate: (value: DateString) => void
	onSetRating: (rating: Rating) => void
	rep: Rep
}

export function RepDialog({
	finalFocus,
	guessField,
	isDeleting,
	isOpen,
	onClose,
	onDelete,
	onNewer,
	onOlder,
	onSetDate,
	onSetRating,
	rep,
}: RepDialogProps) {
	const hasRoomBeside = useMediaQuery(DESKTOP_VIEWPORT)
	const [isExpanded, setIsExpanded] = useState(false)
	// State, not a ref, so the rating keys register once the popup mounts.
	const [popup, setPopup] = useState<HTMLDivElement | null>(null)

	useEffect(() => {
		if (!isOpen) setIsExpanded(false)
	}, [isOpen])

	const { data: card } = useQuery({
		...cardQueries.detail(rep.cardId),
		enabled: isOpen,
	})
	const collectionId = card?.collectionId
	const { data: collection } = useQuery({
		...collectionQueries.detail(collectionId ?? ('' as Id<'collections'>), {
			expandPath: true,
		}),
		enabled: isOpen && collectionId !== undefined,
	})

	const renderSteps = (
		placement: ComponentProps<typeof RepStepButtons>['placement'],
	) => (
		<RepStepButtons
			hotkeyTarget={popup}
			onNewer={onNewer}
			onOlder={onOlder}
			placement={placement}
		/>
	)

	return (
		<DialogContent
			finalFocus={finalFocus}
			// The dialog itself, so its keys work at once without a focus ring
			// on the first breadcrumb.
			initialFocus={() => popup}
			ref={setPopup}
			showCloseButton={false}
			viewportXstyle={[
				styles.viewport,
				isExpanded && styles.expandedViewport,
			]}
			xstyle={[styles.popup, isExpanded && styles.expandedPopup]}
		>
			<DialogTitle xstyle={a11y.visuallyHidden}>Rep editor</DialogTitle>
			<header {...stylex.props(styles.header)}>
				<RepDialogBreadcrumbs
					card={card}
					cardId={rep.cardId}
					collection={collection}
					onNavigate={onClose}
				/>
				<div {...stylex.props(styles.headerActions)}>
					<Button
						aria-expanded={isExpanded}
						aria-label={isExpanded ? 'Collapse rep' : 'Expand rep'}
						iconOnly
						onClick={() => setIsExpanded(expanded => !expanded)}
						xstyle={styles.windowControl}
						shape='round'
						size='micro'
						variant='ghost'
					>
						{isExpanded ? (
							<Minimize2 aria-hidden='true' size={iconSizes.sm} />
						) : (
							<Maximize2 aria-hidden='true' size={iconSizes.sm} />
						)}
					</Button>
					{!hasRoomBeside && renderSteps('header')}
					<DialogClose
						render={
							<Button
								aria-label='Close rep'
								iconOnly
								shape='round'
								size={hasRoomBeside ? 'micro' : 'small'}
								variant='ghost'
							/>
						}
					>
						<X aria-hidden='true' size={iconSizes.sm} />
					</DialogClose>
				</div>
			</header>
			<div
				{...stylex.props(
					styles.body,
					isExpanded && styles.expandedBody,
				)}
			>
				<RatingButtons
					hotkeyTarget={popup}
					onSetRating={onSetRating}
					rating={rep.rating}
				/>
				<div
					// Starts each rep's guess unscrolled, with its own undo.
					key={rep._id}
					{...stylex.props(styles.editor, scrollFade.y)}
				>
					<Textarea
						aria-label='Guess'
						placeholder='Add a guess…'
						value={guessField.value}
						onCommit={guessField.flush}
						onChange={guessField.onChange}
						xstyle={styles.guess}
					/>
				</div>
			</div>
			<footer {...stylex.props(styles.footer)}>
				<div {...stylex.props(styles.footerMetadata)}>
					<RepDatePicker
						date={rep.date as DateString}
						onDateChange={onSetDate}
						size='micro'
						variant='text'
					/>
					{rep.stabilityAfter != null && (
						<RepStrength rep={rep} size='micro' />
					)}
				</div>
				<div {...stylex.props(styles.footerActions)}>
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									aria-label='Rep actions'
									iconOnly
									shape='round'
									size='micro'
									variant='ghost'
								/>
							}
						>
							<Ellipsis aria-hidden='true' size={iconSizes.sm} />
						</DropdownMenuTrigger>
						<DropdownMenuContent align='end'>
							<DropdownMenuItem
								disabled={isDeleting}
								icon={
									<Trash2
										aria-hidden='true'
										size={iconSizes.sm}
									/>
								}
								onClick={onDelete}
								variant='danger'
							>
								Delete
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</footer>
			{hasRoomBeside && renderSteps('beside')}
		</DialogContent>
	)
}
