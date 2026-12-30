import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'

import { Button } from '~/components/ui'
import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import {
	fontSizes,
	fontWeights,
	lineHeights,
	spacing,
} from '~/styles/tokens.stylex'

import { AuthCard } from './AuthCard'

const styles = stylex.create({
	content: {
		gap: spacing.s24,
		display: 'grid',
		textAlign: 'center',
	},
	text: {
		gap: spacing.s8,
		display: 'grid',
	},
	title: {
		fontSize: fontSizes.lg,
		fontWeight: fontWeights.semibold,
		lineHeight: lineHeights.heading,
	},
	message: {
		color: colorsSemantic.textSecondary,
		lineHeight: lineHeights.body,
	},
	actions: {
		gap: spacing.s8,
		display: 'grid',
	},
})

type AuthProblemProps = {
	title: string
	message: string
	/** More ways out, below "Try again". */
	children?: ReactNode
}

/** Says why the app can't open, with a reload to try again. */
export function AuthProblem({ title, message, children }: AuthProblemProps) {
	return (
		<AuthCard>
			<div {...stylex.props(styles.content)}>
				<div role='alert' {...stylex.props(styles.text)}>
					<h1 {...stylex.props(styles.title)}>{title}</h1>
					<p {...stylex.props(styles.message)}>{message}</p>
				</div>
				<div {...stylex.props(styles.actions)}>
					<Button
						size='large'
						onClick={() => window.location.reload()}
					>
						Try again
					</Button>
					{children}
				</div>
			</div>
		</AuthCard>
	)
}
