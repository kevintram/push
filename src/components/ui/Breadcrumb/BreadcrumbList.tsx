import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { fontSizes, spacing } from '~/styles/tokens.stylex'

export interface BreadcrumbListProps extends Omit<
	React.ComponentProps<'ol'>,
	'className' | 'style'
> {
	xstyle?: stylex.StyleXStyles
}

const styles = stylex.create({
	list: {
		gap: spacing.s8,

		listStyle: 'none',
		alignItems: 'center',
		color: colorsSemantic.textSecondary,
		display: 'flex',
		flexWrap: 'wrap',
		fontSize: fontSizes.sm,
		overflowWrap: 'break-word',
		paddingInlineStart: spacing.s0,
	},
})

export function BreadcrumbList({ xstyle, ...props }: BreadcrumbListProps) {
	return (
		<ol
			data-slot='breadcrumb-list'
			{...stylex.props(styles.list, xstyle)}
			{...props}
		/>
	)
}
