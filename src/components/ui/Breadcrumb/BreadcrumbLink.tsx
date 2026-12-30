import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { focusRing } from '~/styles/focusRing'
import { buttonSizes, radii, spacing } from '~/styles/tokens.stylex'

export interface BreadcrumbLinkProps extends Omit<
	useRender.ComponentProps<'a'>,
	'className' | 'style'
> {
	xstyle?: stylex.StyleXStyles
}

const styles = stylex.create({
	link: {
		// Room for the focus ring, without moving the text or reaching the
		// separators.
		marginBlock: `calc((1lh - ${buttonSizes.tiny}) / 2)`,
		marginInline: `calc(${spacing.s6} * -1)`,
		paddingBlock: `calc((${buttonSizes.tiny} - 1lh) / 2)`,
		paddingInline: spacing.s6,

		borderRadius: radii.s6,
		textDecoration: 'none',
		color: {
			default: colorsSemantic.textInteractive,
			':hover': colorsSemantic.textInteractiveHover,
			':active': colorsSemantic.textInteractiveActive,
		},
		transitionDuration: '150ms',
		transitionProperty: 'color',
		transitionTimingFunction: 'ease-in-out',
	},
})

export function BreadcrumbLink({
	render,
	xstyle,
	...props
}: BreadcrumbLinkProps) {
	return useRender({
		defaultTagName: 'a',
		props: mergeProps<'a'>(
			stylex.props(styles.link, focusRing.inside, xstyle),
			props,
		),
		render,
		state: { slot: 'breadcrumb-link' },
	})
}
