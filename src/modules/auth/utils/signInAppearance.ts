import type { SignIn } from '@clerk/react'
import type { ComponentProps } from 'react'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	buttonSizes,
	fonts,
	fontSizes,
	fontWeights,
	radii,
} from '~/styles/tokens.stylex'

/**
 * Themes Clerk's form with the app's tokens. The tokens are CSS variables, so
 * dark mode follows. `AuthCard` draws the card, so Clerk's own is flattened.
 */
export const signInAppearance: ComponentProps<typeof SignIn>['appearance'] = {
	variables: {
		borderRadius: radii.s12,
		colorBackground: colorsSemantic.surfacePrimary,
		colorDanger: colorsSemantic.textDanger,
		colorForeground: colorsSemantic.textPrimary,
		colorInput: colorsSemantic.surfacePrimary,
		colorInputForeground: colorsSemantic.textPrimary,
		colorMutedForeground: colorsSemantic.textSecondary,
		colorNeutral: colorsSemantic.textPrimary,
		colorPrimary: colorsSemantic.surfaceInteractivePrimary,
		colorPrimaryForeground: colorsSemantic.textOnBrand,
		colorRing: colorsSemantic.borderFocus,
		fontFamily: fonts.sans,
	},
	elements: {
		rootBox: { width: '100%' },
		cardBox: {
			border: 'none',
			borderRadius: 0,
			boxShadow: 'none',
			maxWidth: 'none',
			// Clerk draws field edges and focus rings as shadows, which would be
			// cut off now that nothing pads them.
			overflow: 'visible',
			width: '100%',
		},
		card: {
			backgroundColor: 'transparent',
			border: 'none',
			borderRadius: 0,
			boxShadow: 'none',
			overflow: 'visible',
			padding: 0,
		},
		headerTitle: { fontWeight: fontWeights.semibold },
		footer: { background: 'none' },
		formButtonPrimary: {
			boxShadow: 'none',
			fontSize: fontSizes.md,
			fontWeight: fontWeights.regular,
			height: buttonSizes.large,
			// Clerk's gradient.
			'&::after': { display: 'none' },
		},
		socialButtonsBlockButton: { height: buttonSizes.large },
		formFieldInput: {
			fontSize: fontSizes.md,
			height: buttonSizes.large,
			// Clerk caps fields at 36px.
			maxHeight: 'none',
		},
	},
}
