import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'

/**
 * The app's keyboard focus rings. Each follows the corners of what it is drawn
 * on. Use `inside` unless the control has a visible fill or edge of its own.
 */
export const focusRing = stylex.create({
	/** Along the inner edge, so nothing around the control can cut it off. */
	inside: {
		outlineColor: {
			default: colorsSemantic.surfaceTransparent,
			':focus-visible': colorsSemantic.borderFocus,
		},
		outlineOffset: '-2px',
		outlineStyle: 'solid',
		outlineWidth: '2px',
	},
	/** Past a gap, for filled buttons, where it would be lost on the fill. */
	outside: {
		outlineColor: {
			default: colorsSemantic.surfaceTransparent,
			':focus-visible': colorsSemantic.borderFocus,
		},
		outlineOffset: '2px',
		outlineStyle: 'solid',
		outlineWidth: '2px',
	},
	/**
	 * `inside`, for a control whose `::after` stretches over a larger area. The
	 * control places and rounds that `::after` itself.
	 */
	stretched: {
		outlineStyle: 'none',
		'::after': {
			outlineColor: {
				default: colorsSemantic.surfaceTransparent,
				':focus-visible': colorsSemantic.borderFocus,
			},
			outlineOffset: '-2px',
			outlineStyle: 'solid',
			outlineWidth: '2px',
		},
	},
})
