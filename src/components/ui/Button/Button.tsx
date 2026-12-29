import { Button as ButtonPrimitive } from '@base-ui/react/button'
import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	buttonSizes,
	fontSizes,
	fontWeights,
	lineHeights,
	radii,
	spacing,
} from '~/styles/tokens.stylex'

const styles = stylex.create({
	base: {
		borderRadius: radii.s12,
		borderStyle: 'solid',
		borderWidth: '1px',

		gap: spacing.s8,
		paddingBlock: spacing.s0,

		alignItems: 'center',
		display: 'inline-flex',
		justifyContent: 'center',

		// Drops the underline when rendered as a link.
		textDecoration: 'none',
		fontSize: fontSizes.md,
		fontWeight: fontWeights.regular,
		lineHeight: lineHeights.body,
		whiteSpace: 'nowrap',

		cursor: 'pointer',
		filter: {
			default: 'none',
			':active': 'none',
		},
		// The outline is only the focus ring; each variant sets the visible edge
		// with borderColor.
		outlineColor: {
			default: colorsSemantic.surfaceTransparent,
			':focus-visible': colorsSemantic.borderFocus,
		},
		outlineOffset: '2px',
		outlineStyle: 'solid',
		outlineWidth: '2px',
		transform: {
			default: 'scale(1)',
			':active': 'scale(0.97)',
		},
		transitionDuration: {
			default: '125ms, 125ms, 125ms, 125ms, 389ms',
			'@media (prefers-reduced-motion: reduce)': '1ms',
		},
		transitionProperty:
			'background-color, border-color, color, filter, transform',
		transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
		userSelect: 'none',
	},
	iconButton: {
		paddingInline: spacing.s0,
		aspectRatio: '1 / 1',
	},
	disabled: {
		boxShadow: 'none',
		cursor: 'not-allowed',
		filter: {
			default: 'none',
			':active': 'none',
		},
		transform: {
			default: 'none',
			':active': 'none',
		},
	},
})

const variants = stylex.create({
	primary: {
		borderColor: colorsSemantic.surfaceTransparent,
		backgroundColor: {
			default: colorsSemantic.surfaceInteractivePrimary,
			':hover': colorsSemantic.surfaceInteractivePrimaryHover,
			':active': colorsSemantic.surfaceInteractivePrimaryActive,
		},
		color: {
			default: colorsSemantic.textOnBrand,
			':hover': colorsSemantic.textOnBrand,
			':active': colorsSemantic.textOnBrand,
		},
	},
	secondary: {
		borderColor: colorsSemantic.surfaceTransparent,
		backgroundColor: {
			default: colorsSemantic.surfaceInteractiveSecondary,
			':hover': colorsSemantic.surfaceInteractiveSecondaryHover,
			':active': colorsSemantic.surfaceInteractiveSecondaryActive,
		},
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
			':active': colorsSemantic.textInteractiveActive,
		},
	},
	outline: {
		borderColor: colorsSemantic.borderPrimary,
		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			':hover': colorsSemantic.surfaceTransparentHover,
			':active': colorsSemantic.surfaceTransparentActive,
		},
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
			':active': colorsSemantic.textInteractiveActive,
		},
	},
	ghost: {
		borderColor: colorsSemantic.surfaceTransparent,
		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			':hover': colorsSemantic.surfaceTransparentHover,
			':active': colorsSemantic.surfaceTransparentActive,
		},
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
			':active': colorsSemantic.textInteractiveActive,
		},
	},
	raised: {
		borderColor: colorsSemantic.borderSubtle,
		backgroundColor: {
			default: colorsSemantic.surfaceInteractiveRaised,
			':hover': colorsSemantic.surfaceInteractiveRaisedHover,
			':active': colorsSemantic.surfaceInteractiveRaisedActive,
		},
		boxShadow: `0 1px 3px ${colorsSemantic.shadowPrimary}`,
		color: colorsSemantic.textPrimary,
	},
	danger: {
		borderColor: colorsSemantic.surfaceTransparent,
		backgroundColor: {
			default: colorsSemantic.surfaceInteractiveDanger,
			':hover': colorsSemantic.surfaceInteractiveDangerHover,
			':active': colorsSemantic.surfaceInteractiveDangerActive,
		},
		color: {
			default: colorsSemantic.textOnDanger,
			':hover': colorsSemantic.textOnDanger,
			':active': colorsSemantic.textOnDanger,
		},
	},
})

// Holds each variant's pressed colors while the button is active.
const activeVariants = stylex.create({
	primary: {
		backgroundColor: colorsSemantic.surfaceInteractivePrimaryActive,
		color: colorsSemantic.textOnBrand,
	},
	secondary: {
		backgroundColor: colorsSemantic.surfaceInteractiveSecondaryActive,
		color: colorsSemantic.textInteractiveActive,
	},
	outline: {
		backgroundColor: colorsSemantic.surfaceTransparentActive,
		color: colorsSemantic.textInteractiveActive,
	},
	ghost: {
		backgroundColor: colorsSemantic.surfaceTransparentActive,
		color: colorsSemantic.textInteractiveActive,
	},
	raised: {
		backgroundColor: colorsSemantic.surfaceInteractiveRaisedActive,
		color: colorsSemantic.textPrimary,
	},
	danger: {
		backgroundColor: colorsSemantic.surfaceInteractiveDangerActive,
		color: colorsSemantic.textOnDanger,
	},
})

const disabledVariants = stylex.create({
	brand: {
		borderColor: {
			default: colorsSemantic.surfaceTransparent,
			':hover': colorsSemantic.surfaceTransparent,
			':active': colorsSemantic.surfaceTransparent,
		},
		backgroundColor: {
			default: colorsSemantic.surfaceInteractivePrimaryDisabled,
			':hover': colorsSemantic.surfaceInteractivePrimaryDisabled,
			':active': colorsSemantic.surfaceInteractivePrimaryDisabled,
		},
		color: colorsSemantic.textOnBrandDisabled,
	},
	ghost: {
		borderColor: {
			default: colorsSemantic.surfaceTransparent,
			':hover': colorsSemantic.surfaceTransparent,
			':active': colorsSemantic.surfaceTransparent,
		},
		backgroundColor: {
			default: colorsSemantic.surfaceTransparent,
			':hover': colorsSemantic.surfaceTransparent,
			':active': colorsSemantic.surfaceTransparent,
		},
		color: colorsSemantic.textInteractiveDisabled,
	},
	// Stays opaque, since it can sit on a dimmed page.
	raised: {
		backgroundColor: {
			default: colorsSemantic.surfaceInteractiveRaised,
			':hover': colorsSemantic.surfaceInteractiveRaised,
			':active': colorsSemantic.surfaceInteractiveRaised,
		},
		color: colorsSemantic.textDisabled,
	},
	generic: {
		borderColor: {
			default: colorsSemantic.borderDisabled,
			':hover': colorsSemantic.borderDisabled,
			':active': colorsSemantic.borderDisabled,
		},
		backgroundColor: {
			default: colorsSemantic.surfaceInteractiveSecondaryDisabled,
			':hover': colorsSemantic.surfaceInteractiveSecondaryDisabled,
			':active': colorsSemantic.surfaceInteractiveSecondaryDisabled,
		},
		color: colorsSemantic.textDisabled,
	},
})

const sizeVariants = stylex.create({
	micro: {
		borderRadius: radii.s8,
		gap: spacing.s4,
		paddingInline: spacing.s8,
		blockSize: buttonSizes.micro,
		fontSize: fontSizes.sm,
	},
	tiny: {
		borderRadius: radii.s8,
		gap: spacing.s4,
		paddingInline: spacing.s8,
		blockSize: buttonSizes.tiny,
		fontSize: fontSizes.sm,
	},
	small: {
		gap: spacing.s4,
		paddingInline: spacing.s8,
		blockSize: buttonSizes.small,
	},
	medium: {
		paddingInline: spacing.s12,
		blockSize: buttonSizes.medium,
	},
	large: {
		paddingInline: spacing.s12,
		blockSize: buttonSizes.large,
	},
})

const shapeVariants = stylex.create({
	square: {},
	round: { borderRadius: radii.full },
})

type ButtonVariant = keyof typeof variants
export type ButtonSize = keyof typeof sizeVariants
type ButtonShape = keyof typeof shapeVariants

export interface ButtonProps extends Omit<
	React.ComponentProps<typeof ButtonPrimitive>,
	'className' | 'style' | 'prefix' | 'suffix'
> {
	variant?: ButtonVariant
	size?: ButtonSize
	shape?: ButtonShape
	/** Squares the button off for a lone icon. Give it an `aria-label`. */
	iconOnly?: boolean
	/**
	 * Keeps the pressed look, e.g. for a toggle whose panel is open. Visual
	 * only: pair it with `aria-pressed` or `aria-expanded` as appropriate.
	 */
	active?: boolean
	xstyle?: stylex.StyleXStyles
}

export function Button({
	variant = 'primary',
	size = 'medium',
	shape = 'square',
	disabled,
	children,
	ref,
	iconOnly = false,
	active = false,
	xstyle,
	...props
}: ButtonProps) {
	const styleProps = stylex.props(
		styles.base,
		variants[variant],
		active && activeVariants[variant],
		sizeVariants[size],
		iconOnly && styles.iconButton,
		shapeVariants[shape],
		disabled && styles.disabled,
		disabled &&
			(variant === 'primary'
				? disabledVariants.brand
				: variant === 'ghost'
					? disabledVariants.ghost
					: variant === 'raised'
						? disabledVariants.raised
						: disabledVariants.generic),
		xstyle,
	)

	return (
		<ButtonPrimitive
			ref={ref}
			disabled={disabled}
			{...styleProps}
			{...props}
		>
			{children}
		</ButtonPrimitive>
	)
}
