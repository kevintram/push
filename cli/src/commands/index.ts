import { auth } from './auth'
import { card } from './card'
import { collection } from './collection'
import type { Entry } from './command'
import { completion } from './completion'
import { mcpServer } from './mcpServer'
import { rep } from './rep'
import { section } from './section'
import { dueView, flaggedView, lateView, newView, searchView } from './views'

export const COMMANDS: ReadonlyArray<Entry> = [
	dueView,
	lateView,
	newView,
	flaggedView,
	searchView,
	card,
	rep,
	collection,
	section,
	auth,
	completion,
	mcpServer(() => COMMANDS),
]
