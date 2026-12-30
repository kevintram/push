import * as stylex from '@stylexjs/stylex'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useEffect, useRef, useState } from 'react'

import { ResizeHandle } from '~/components/ResizeHandle'
import { useResizableWidth } from '~/hooks/useResizableWidth'
import { CardNavigationHotkeys } from '~/modules/reps/components/CardNavigationHotkeys'
import type { RepFormDraft } from '~/modules/reps/components/RepForm'
import type { Card } from '~/modules/reps/types/rep.types'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { baseColors } from '~/styles/colors/colorsPrimitive.stylex'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { breakpoints, radii, spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'
import { readStoredBoolean, writeStoredBoolean } from '~/utils/storage'

import { CardReviewView } from './CardReviewView'
import { ReviewQueueEmpty } from './ReviewQueueEmpty'
import { ReviewQueueSidebar } from './ReviewQueueSidebar'
import { ReviewQueueToolbar } from './ReviewQueueToolbar'
import { useReviewQueueSelection } from './useReviewQueueSelection'

type ReviewQueueWorkspaceProps = {
	cards: ReadonlyArray<Card>
	title: string
	today: DateString
}

const TABLET_VIEWPORT_QUERY = '(min-width: 768px)'
const QUEUE_SIDEBAR_STORAGE_KEY = 'reviewQueueSidebarOpen'

function isTabletViewport() {
	return (
		typeof window === 'undefined' ||
		typeof window.matchMedia !== 'function' ||
		window.matchMedia(TABLET_VIEWPORT_QUERY).matches
	)
}

const styles = stylex.create({
	shell: {
		blockSize: '100%',
		display: 'flex',
		flexDirection: 'column',
		minBlockSize: 0,
		minInlineSize: 0,
		overflowY: 'hidden',

		borderColor: colorsSemantic.borderSubtle,
		borderRadius: {
			default: 0,
			[breakpoints.tablet]: radii.s16,
		},
		borderStyle: 'solid',
		borderWidth: 1,
		backgroundColor: colorsSemantic.surfaceTertiary,
	},
	panels: {
		padding: spacing.s8,
		gap: spacing.s8,
		display: 'flex',
		flexBasis: 0,
		flexDirection: 'row',
		flexGrow: 1,
		flexShrink: 1,
		minBlockSize: 0,
		minInlineSize: 0,
	},
	panelsCollapsed: {
		paddingInline: spacing.s4,
		paddingBlockEnd: spacing.s4,
	},
	// Stays mounted while the queue sidebar is closed, so a drag on its handle
	// can open it.
	sidebarSlot: {
		display: 'flex',
		flexShrink: 0,
		// TODO: add mobile drawer
		// Leaves the card at least half the row; the only bound on dragging wider.
		maxInlineSize: '50%',
		minBlockSize: 0,
		position: 'relative',
	},
	sidebarSlotWidth: (width: number) => ({
		inlineSize: `${width}px`,
	}),
	// Takes no room and cancels the panels gap, so the card keeps the row.
	sidebarSlotClosed: {
		inlineSize: 0,
		marginInlineStart: `calc(-1 * ${spacing.s8})`,
	},
	// The middle of the panels gap beside the card.
	resizeHandle: {
		insetInlineStart: `calc(${spacing.s8} / -2)`,
	},
	// Ends the 12px handle at the collapsed panels' edge. The padding is only
	// 4px, and anything past it would scroll the workspace sideways.
	resizeHandleClosed: {
		insetInlineStart: `calc(${spacing.s4} - ${spacing.s12} / 2)`,
	},
	cardColumn: {
		gap: spacing.s4,
		display: 'flex',
		flexBasis: 0,
		flexDirection: 'column',
		flexGrow: 1,
		flexShrink: 1,
		minBlockSize: 0,
		minInlineSize: 0,
	},
	// Toolbar controls and the sidebar close button are both 36px; offset by
	// the sidebar's 1px top border so their centers line up. With the sidebar
	// closed there is nothing to align with, so the toolbar sits flush.
	toolbarBesideSidebar: {
		paddingBlockEnd: spacing.s8,
		paddingBlockStart: `calc(${spacing.s8} + 1px)`,
	},
	cardPanel: {
		borderColor: {
			default: colorsSemantic.borderSubtle,
			'@media (prefers-color-scheme: dark)': baseColors.transparent,
		},
		borderRadius: radii.s20,
		borderStyle: 'solid',
		borderWidth: 1,
		overflow: 'hidden',
		backgroundColor: colorsSemantic.surfacePrimary,
		boxShadow: {
			default: 'none',
			[breakpoints.desktop]: `0 0 4px ${colorsSemantic.shadowSubtle}`,
		},
		display: 'flex',
		flexBasis: 0,
		flexGrow: 1,
		flexShrink: 1,
		minBlockSize: 0,
		minInlineSize: 0,
	},
})

export function ReviewQueueWorkspace({
	cards,
	title,
	today,
}: ReviewQueueWorkspaceProps) {
	// The preference describes the tablet-and-up layout. Small viewports always
	// start closed and never overwrite it.
	const [queueSidebarPreferred, setQueueSidebarPreferred] = useState(
		() =>
			isTabletViewport() &&
			readStoredBoolean(QUEUE_SIDEBAR_STORAGE_KEY, true),
	)
	const queueSidebarToggleRef = useRef<HTMLButtonElement>(null)
	const queueSidebarSlotRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		if (typeof window.matchMedia !== 'function') {
			return
		}

		const tabletViewport = window.matchMedia(TABLET_VIEWPORT_QUERY)
		const closeSidebarOnSmallViewport = (event: MediaQueryListEvent) => {
			if (!event.matches) {
				setQueueSidebarPreferred(false)
			}
		}

		tabletViewport.addEventListener('change', closeSidebarOnSmallViewport)

		return () => {
			tabletViewport.removeEventListener(
				'change',
				closeSidebarOnSmallViewport,
			)
		}
	}, [])

	const {
		currentCard,
		canGoPrevious,
		canGoNext,
		goPrevious,
		goNext,
		selectCard,
		returnTo,
	} = useReviewQueueSelection(cards)

	// An empty queue has nothing to list, so its sidebar stays shut, keeping the
	// preference for when it has cards again.
	const isEmpty = cards.length === 0
	const queueSidebarOpen = queueSidebarPreferred && !isEmpty

	// The draft of a review undone after the queue moved on from its card,
	// held until the card is back and left again.
	const [restored, setRestored] = useState<{
		cardId: Card['_id']
		draft: RepFormDraft
	} | null>(null)
	const showingRestored =
		restored !== null && restored.cardId === currentCard?._id
	useEffect(() => {
		if (showingRestored) return () => setRestored(null)
	}, [showingRestored])

	const setQueueSidebarPreference = (open: boolean) => {
		setQueueSidebarPreferred(open)
		if (isTabletViewport()) {
			writeStoredBoolean(QUEUE_SIDEBAR_STORAGE_KEY, open)
		}
	}

	const { width: queueSidebarWidth, handleProps } = useResizableWidth({
		storageKey: 'reviewQueueSidebarWidth',
		defaultWidth: 320,
		minWidth: 240,
		edge: 'start',
		collapse: {
			isCollapsed: !queueSidebarOpen,
			onCollapsedChange: isCollapsed =>
				setQueueSidebarPreference(!isCollapsed),
		},
	})

	const onQueueSidebarToggle = () => {
		setQueueSidebarPreference(!queueSidebarOpen)
	}

	// The close control lives inside the sidebar, so closing would drop focus
	// to the document body. Hand it back to the toolbar toggle instead.
	const onQueueSidebarClose = () => {
		setQueueSidebarPreference(false)
		queueSidebarToggleRef.current?.focus()
	}

	// Closing from inside the sidebar goes through `onQueueSidebarClose`, so
	// focus lands on the toolbar toggle instead of dropping to the page.
	useHotkey(
		appHotkeys.toggleQueue,
		() => {
			if (queueSidebarSlotRef.current?.contains(document.activeElement)) {
				onQueueSidebarClose()
			} else {
				onQueueSidebarToggle()
			}
		},
		{ enabled: !isEmpty },
	)

	return (
		<section
			aria-label={`${title} review workspace`}
			{...stylex.props(styles.shell)}
		>
			<CardNavigationHotkeys
				canGoPrevious={canGoPrevious}
				canGoNext={canGoNext}
				previousHotkey={appHotkeys.previousCard}
				nextHotkey={appHotkeys.nextCard}
				onPrevious={goPrevious}
				onNext={goNext}
			/>
			<div
				{...stylex.props(
					styles.panels,
					!queueSidebarOpen && styles.panelsCollapsed,
				)}
			>
				<div {...stylex.props(styles.cardColumn)}>
					<div
						{...stylex.props(
							queueSidebarOpen && styles.toolbarBesideSidebar,
						)}
					>
						<ReviewQueueToolbar
							title={title}
							count={cards.length}
							canGoPrevious={canGoPrevious}
							canGoNext={canGoNext}
							queueSidebarOpen={queueSidebarOpen}
							queueSidebarToggleRef={queueSidebarToggleRef}
							onPrevious={goPrevious}
							onNext={goNext}
							onQueueSidebarToggle={onQueueSidebarToggle}
						/>
					</div>
					<section
						aria-label='Current card'
						{...stylex.props(styles.cardPanel)}
					>
						{currentCard === null ? (
							<ReviewQueueEmpty />
						) : (
							<CardReviewView
								// Starts over once a draft is restored, even if
								// the user is already back on its card.
								key={`${currentCard._id}:${showingRestored}`}
								card={currentCard}
								// Most queues drop a card once it has a new
								// rep. This moves on in those that keep it.
								onCreated={goNext}
								onUndone={draft => {
									setRestored({
										cardId: currentCard._id,
										draft,
									})
									returnTo(currentCard._id)
								}}
								restoredDraft={
									showingRestored ? restored.draft : undefined
								}
								today={today}
							/>
						)}
					</section>
				</div>
				<div
					ref={queueSidebarSlotRef}
					{...stylex.props(
						styles.sidebarSlot,
						queueSidebarOpen
							? styles.sidebarSlotWidth(queueSidebarWidth)
							: styles.sidebarSlotClosed,
					)}
				>
					{queueSidebarOpen && (
						<ReviewQueueSidebar
							cards={cards}
							today={today}
							currentCardId={currentCard?._id ?? null}
							onCardClick={selectCard}
							onClose={onQueueSidebarClose}
						/>
					)}
					{!isEmpty && (
						<ResizeHandle
							{...handleProps}
							xstyle={
								queueSidebarOpen
									? styles.resizeHandle
									: styles.resizeHandleClosed
							}
						/>
					)}
				</div>
			</div>
		</section>
	)
}
