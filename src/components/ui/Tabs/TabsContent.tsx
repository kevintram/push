import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import * as stylex from '@stylexjs/stylex'

import { focusRing } from '~/styles/focusRing'

export type TabsContentProps = Omit<
	React.ComponentProps<typeof TabsPrimitive.Panel>,
	'className' | 'style'
>

export function TabsContent(props: TabsContentProps) {
	return (
		<TabsPrimitive.Panel {...stylex.props(focusRing.inside)} {...props} />
	)
}
