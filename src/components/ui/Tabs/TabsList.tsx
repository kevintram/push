import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import * as stylex from '@stylexjs/stylex'

import { colorsSemantic } from '~/styles/colors/colorsSemantic.stylex'
import { radii } from '~/styles/tokens.stylex'

import { tabsConsts } from './tabs.stylex'
import { type TabsVariant, TabsVariantContext } from './TabsContext'

export interface TabsListProps extends Omit<
	React.ComponentProps<typeof TabsPrimitive.List>,
	'className' | 'style'
> {
	variant?: TabsVariant
	xstyle?: stylex.StyleXStyles
}

const styles = stylex.create({
	base: {
		alignItems: 'center',
		display: 'inline-flex',
		flexDirection: {
			default: 'row',
			':is([data-orientation="vertical"])': 'column',
		},
		inlineSize: {
			default: 'fit-content',
			':is([data-orientation="vertical"])': 'auto',
		},
		justifyContent: 'center',
	},
	default: {
		borderRadius: radii.s12,
		backgroundColor: colorsSemantic.surfaceSecondary,
		color: colorsSemantic.textSecondary,
	},
	line: {
		borderBlockEndColor: {
			default: colorsSemantic.borderSubtle,
			':is([data-orientation="vertical"])':
				colorsSemantic.surfaceTransparent,
		},
		borderBlockEndStyle: 'solid',
		borderBlockEndWidth: tabsConsts.borderWidth,
		borderInlineEndColor: {
			default: colorsSemantic.surfaceTransparent,
			':is([data-orientation="vertical"])': colorsSemantic.borderSubtle,
		},
		borderInlineEndStyle: 'solid',
		borderInlineEndWidth: tabsConsts.borderWidth,
	},
})

const variantStyles: Record<TabsVariant, stylex.StyleXStyles> = {
	default: styles.default,
	line: styles.line,
}

export function TabsList({ variant = 'default', ...props }: TabsListProps) {
	return (
		<TabsVariantContext value={variant}>
			<TabsPrimitive.List
				{...stylex.props(
					styles.base,
					variantStyles[variant],
					props.xstyle,
				)}
				{...props}
			/>
		</TabsVariantContext>
	)
}
