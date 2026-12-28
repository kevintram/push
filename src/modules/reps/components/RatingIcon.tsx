import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { iconSizes } from '~/styles/tokens.stylex'

import type { Rating } from '../types/rep.types'
import { ratings } from './repRatings'

// Drawn on a 16px grid, so the glyph lands on whole pixels.
const SQUARE_SIZE = 16
const GLYPH_SIZE = 10
const GLYPH_OFFSET = (SQUARE_SIZE - GLYPH_SIZE) / 2

const styles = stylex.create({
	icon: {
		blockSize: iconSizes.sm,
		display: 'block',
		flexShrink: 0,
		inlineSize: iconSizes.sm,
	},
	glyph: { color: colorsSemantic.textOnRating },
	miss: { fill: colorsSemantic.ratingMiss },
	hard: { fill: colorsSemantic.ratingHard },
	good: { fill: colorsSemantic.ratingGood },
	easy: { fill: colorsSemantic.ratingEasy },
})

type RatingIconProps = {
	rating: Rating
	xstyle?: stylex.StyleXStyles
}

/**
 * A rating as a rounded square in its color under a white glyph. Decorative:
 * the text or control beside it names the rating.
 */
export function RatingIcon({ rating, xstyle }: RatingIconProps) {
	const Glyph = ratings[rating].Icon

	return (
		<svg
			aria-hidden='true'
			viewBox={`0 0 ${SQUARE_SIZE} ${SQUARE_SIZE}`}
			{...stylex.props(styles.icon, xstyle)}
		>
			<rect
				height={SQUARE_SIZE}
				rx={6}
				width={SQUARE_SIZE}
				{...stylex.props(styles[rating])}
			/>
			<Glyph
				size={GLYPH_SIZE}
				strokeWidth={3}
				x={GLYPH_OFFSET}
				y={GLYPH_OFFSET}
				{...stylex.props(styles.glyph)}
			/>
		</svg>
	)
}
