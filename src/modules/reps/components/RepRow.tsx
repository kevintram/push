import * as stylex from '@stylexjs/stylex'

import { DialogTrigger } from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { textFade } from '~/styles/textFade'
import { fontSizes, layout, radii, spacing } from '~/styles/tokens.stylex'
import type { DateString } from '~/types/date'

import type { Rating, Rep } from '../types/rep.types'
import { RatingPicker } from './RatingPicker'
import { RepDate } from './RepDate'
import { RepNotesIndicator } from './RepNotesIndicator'
import { RepRowMenu } from './RepRowMenu'
import { RepStrength } from './RepStrength'

// The columns beside the description take about 300px, so below this the
// description would have too little room to read. Matches `RepList`. A
// local string, not a shared constant: StyleX can leave an imported at-rule
// key unresolved in dev, emitting invalid CSS.
const wide = '@container (min-width: 440px)'
// Stacked rows run out of room for the whole details line, so the strength
// change drops first, then the strength itself.
const noStrengthChange = '@container (width < 300px)'
const noStrength = '@container (width < 280px)'

const styles = stylex.create({
	// A table row. Once the list is wide enough, the notes, date, and strength
	// get their own columns. Stacked, they move to a details line under the
	// description, so the row keeps only the rating, description, and actions
	// columns.
	row: {
		// Acts as a minimum on a table row.
		blockSize: {
			default: null,
			[wide]: '44px',
		},
		// Contains the trigger's stretched highlight.
		position: 'relative',

		cursor: 'pointer',
	},
	// Above the trigger's stretched highlight, so the control stays clickable
	// or its tooltip can show. Cells raised only for a tooltip forward clicks
	// to `onOpen`.
	raised: {
		position: 'relative',
		zIndex: 1,
	},
	muted: {
		color: colorsSemantic.textSecondary,
	},
	stackedHidden: {
		display: {
			default: 'none',
			[wide]: 'inline',
		},
	},

	cell: {
		paddingBlock: spacing.s4,
		paddingInline: 0,
	},
	// Every cell after the rating's.
	gap: {
		paddingInlineStart: {
			default: spacing.s8,
			[wide]: spacing.s16,
		},
	},
	// Stacked, the rating and actions sit on the description's line.
	edge: {
		verticalAlign: {
			default: 'top',
			[wide]: 'middle',
		},
	},
	// Takes the room the other columns, sized to their content, leave. The
	// maximum stops a description, which never wraps, from widening the table
	// past its container.
	description: {
		inlineSize: '100%',
		maxInlineSize: 0,
	},
	// Opens the rep. Fills the cell so the fade only reaches text long
	// enough to run into it.
	trigger: {
		padding: 0,

		alignItems: 'center',
		display: 'flex',
		inlineSize: '100%',

		fontFamily: 'inherit',
		fontSize: fontSizes.sm,
		textAlign: 'start',

		backgroundColor: colorsSemantic.surfaceTransparent,
		color: colorsSemantic.textPrimary,
		cursor: 'pointer',

		borderWidth: 0,
		outlineStyle: 'none',

		// Stretched over the row, so the whole row is the trigger, and drawn as
		// its highlight and focus ring. It bleeds past the text like a card row.
		'::after': {
			insetBlock: 0,
			insetInline: `calc(${layout.rowBleed} * -1)`,
			content: '""',
			position: 'absolute',

			borderRadius: radii.s12,
			backgroundColor: {
				default: colorsSemantic.surfaceTransparent,
				[stylex.when.ancestor(':hover')]:
					colorsSemantic.surfaceTransparentHover,
			},

			outlineColor: {
				default: colorsSemantic.surfaceTransparent,
				':focus-visible': colorsSemantic.borderFocus,
			},
			outlineOffset: '-2px',
			outlineStyle: 'solid',
			outlineWidth: '2px',
		},
	},

	// The stacked row's notes marker, date, and strength, under the
	// description. It runs out of the description cell and under the actions.
	details: {
		alignItems: 'center',
		columnGap: spacing.s8,
		display: {
			default: 'flex',
			[wide]: 'none',
		},
		// Sized to its items, so they overflow the cell rather than shrink.
		inlineSize: 'max-content',

		fontSize: fontSizes.sm,
	},
	// Sets the details line off from the description above it. Without a
	// description, the details line is the row's only line and needs no gap.
	secondLine: {
		marginBlockStart: spacing.s4,
	},
	detailsStrength: {
		display: {
			default: 'contents',
			[noStrength]: 'none',
		},
	},
	strengthChange: {
		display: {
			default: null,
			[noStrengthChange]: 'none',
		},
	},
	// A notes, date, or strength column, shown only in the table.
	column: {
		display: {
			default: 'none',
			[wide]: 'table-cell',
		},
		whiteSpace: 'nowrap',

		fontSize: fontSizes.sm,
	},
	// Centers the icon on the line rather than sitting it on the baseline.
	notesIndicator: {
		verticalAlign: 'middle',
	},
})

type RepRowProps = {
	onDelete: () => void
	onOpen: () => void
	onSetRating: (rating: Rating) => void
	rep: Rep
}

/**
 * A rep as a table row. Render it inside the rep's `Dialog`, which the
 * row's trigger opens.
 */
export function RepRow({ onDelete, onOpen, onSetRating, rep }: RepRowProps) {
	const description = rep.description.trim()
	// Reps store the client's local `DateString`.
	const date = rep.date as DateString

	const hasDescription = description.length > 0
	const hasNotes = rep.notes.trim().length > 0
	// A rep whose replay hasn't run has no strength. The table keeps its
	// dash so the column stays readable, but the details line drops it.
	const hasStrength = rep.stabilityAfter != null

	const metadataCell = [styles.cell, styles.gap, styles.column, styles.raised]

	return (
		<tr {...stylex.props(styles.row, stylex.defaultMarker())}>
			<td {...stylex.props(styles.cell, styles.edge, styles.raised)}>
				<RatingPicker onSetRating={onSetRating} rating={rep.rating} />
			</td>

			<td {...stylex.props(styles.cell, styles.gap, styles.description)}>
				{/* Without a description there is nothing to name the row, so
				the trigger takes its name from aria-label. */}
				<DialogTrigger
					aria-label={hasDescription ? undefined : 'Open rep'}
					{...stylex.props(styles.trigger)}
				>
					{hasDescription ? (
						<span {...stylex.props(textFade.line)}>
							{description}
						</span>
					) : (
						// The table fills the empty cell with a dash, like the
						// strength.
						<span
							aria-hidden='true'
							{...stylex.props(
								styles.stackedHidden,
								styles.muted,
							)}
						>
							—
						</span>
					)}
				</DialogTrigger>
				<div
					onClick={onOpen}
					{...stylex.props(
						styles.details,
						styles.raised,
						hasDescription && styles.secondLine,
					)}
				>
					{hasNotes ? <RepNotesIndicator notes={rep.notes} /> : null}
					<RepDate date={date} />
					{hasStrength ? (
						<span {...stylex.props(styles.detailsStrength)}>
							<RepStrength
								changeXstyle={styles.strengthChange}
								rep={rep}
								size='micro'
							/>
						</span>
					) : null}
				</div>
			</td>

			<td onClick={onOpen} {...stylex.props(metadataCell)}>
				{hasNotes ? (
					<RepNotesIndicator
						notes={rep.notes}
						xstyle={styles.notesIndicator}
					/>
				) : null}
			</td>

			<td onClick={onOpen} {...stylex.props(metadataCell)}>
				<RepDate date={date} />
			</td>

			<td onClick={onOpen} {...stylex.props(metadataCell)}>
				<RepStrength rep={rep} size='micro' />
			</td>

			<td
				{...stylex.props(
					styles.cell,
					styles.gap,
					styles.edge,
					styles.raised,
				)}
			>
				<RepRowMenu onDelete={onDelete} />
			</td>
		</tr>
	)
}
