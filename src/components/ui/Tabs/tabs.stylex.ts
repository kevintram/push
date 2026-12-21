import * as stylex from '@stylexjs/stylex'

const BORDER_WIDTH = '1px'

// Shared by TabsList and TabsTrigger so the active line tab's indicator
// overlaps the list's track border without a double line.
export const tabsConsts = stylex.defineConsts({
	borderWidth: BORDER_WIDTH,
	borderOverlap: `-${BORDER_WIDTH}`,
})
