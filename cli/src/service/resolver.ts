import type { Id } from '../../../convex/_generated/dataModel'
import type { CollectionListItem } from '../../../convex/validators/collections'
import type { Section } from '../../../convex/validators/sections'
import { CliError } from '../output/errors'

/*
 * Resolves collection and section names or ids. Collections nest to any depth,
 * so ambiguous titles list every match with its full ancestor path and can be
 * narrowed with `--in <parent>`.
 */

export function indexCollections(
	collections: ReadonlyArray<CollectionListItem>,
): Map<Id<'collections'>, CollectionListItem> {
	return new Map(collections.map(c => [c._id, c]))
}

/** Root-first path including the collection itself: "Biology / Cell Anatomy". */
export function collectionPath(
	collectionId: Id<'collections'>,
	byId: ReadonlyMap<
		Id<'collections'>,
		{ title: string; path: Array<Id<'collections'>> }
	>,
): string {
	const collection = byId.get(collectionId)
	if (!collection) return ''
	const titles = [
		...collection.path.map(id => byId.get(id)?.title).filter(Boolean),
		collection.title,
	]
	return titles.join(' / ')
}

export function resolveCollection(
	collections: ReadonlyArray<CollectionListItem>,
	ref: string,
	parentRef?: string,
	parentFlag = '--in',
): CollectionListItem {
	const byId = indexCollections(collections)
	let candidates = collections

	if (parentRef !== undefined) {
		const parent = resolveCollection(collections, parentRef)
		candidates = collections.filter(c => c.parentId === parent._id)
	}

	const byExactId = candidates.find(c => c._id === ref)
	if (byExactId) return byExactId

	const byTitle = candidates.filter(c => c.title === ref)
	if (byTitle.length === 1) return byTitle[0]!
	if (byTitle.length > 1) {
		const lines = byTitle.map(
			c => `  ${c._id}  ${collectionPath(c._id, byId)}`,
		)
		throw new CliError(
			'ambiguous',
			`Multiple collections match "${ref}":\n${lines.join('\n')}\nUse an id or narrow with ${parentFlag} <parent>.`,
		)
	}

	throw new CliError('not_found', `Collection not found: ${ref}`)
}

export function resolveSection(
	sections: ReadonlyArray<Section>,
	ref: string,
): Section {
	const byExactId = sections.find(s => s._id === ref)
	if (byExactId) return byExactId

	const byTitle = sections.filter(s => s.title === ref)
	if (byTitle.length === 1) return byTitle[0]!
	if (byTitle.length > 1) {
		const lines = byTitle.map(s => `  ${s._id}  ${s.title}`)
		throw new CliError(
			'ambiguous',
			`Multiple sections match "${ref}":\n${lines.join('\n')}\nUse an id.`,
		)
	}

	throw new CliError('not_found', `Section not found: ${ref}`)
}
