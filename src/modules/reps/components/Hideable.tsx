import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'

const styles = stylex.create({
	hidden: { visibility: 'hidden' },
})

type HideableProps = {
	children?: ReactNode
	hidden: boolean
	xstyle?: stylex.StyleXStyles
}

/** Hides its content but keeps its space, so nothing moves when it shows. */
export function Hideable({ children, hidden, xstyle }: HideableProps) {
	return (
		<div
			aria-hidden={hidden || undefined}
			inert={hidden || undefined}
			{...stylex.props(xstyle, hidden && styles.hidden)}
		>
			{children}
		</div>
	)
}
