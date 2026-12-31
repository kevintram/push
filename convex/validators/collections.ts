import { type Infer, v } from 'convex/values'

export const collectionBase = v.object({
	title: v.string(),
	description: v.string(),
	parentId: v.optional(v.id('collections')),
	ownerId: v.string(),
	// Derived from `title` and `description`. Server-owned: never settable by a
	// client, always recomputed alongside the fields it mirrors.
	searchText: v.string(),
	// The ancestor chain, root-first, excluding the collection itself: a root collection
	// has `path: []`. Derived from `parentId`. Server-owned: never settable by a
	// client, always recomputed alongside the reparenting that invalidates it.
	path: v.array(v.id('collections')),
	// How many cards are directly in the collection, not in its subcollections.
	// Server-owned. Absent only on collections created before counting existed,
	// until `migrations.backfillCollectionContents` counts them.
	cardCount: v.optional(v.number()),
	// When something directly inside the collection was last added, removed,
	// moved in or out, or renamed, as epoch ms. Works like a macOS folder:
	// editing a card's text or changing a subcollection's contents doesn't
	// count. Server-owned, and absent under the same condition as `cardCount`.
	modifiedAt: v.optional(v.number()),
})

export const collectionRead = collectionBase.extend({
	_id: v.id('collections'),
	_creationTime: v.number(),
})

// A collection with its count and date resolved, for lists that show them.
export const collectionListItem = collectionRead
	.omit('cardCount', 'modifiedAt')
	.extend({
		// Includes the cards in its subcollections, at any depth.
		totalCardCount: v.number(),
		modifiedAt: v.number(),
	})

export const collectionDetail = collectionRead.omit('path').extend({
	path: v.union(v.array(v.id('collections')), v.array(collectionRead)),
})

// Collections are created from an empty "add" button, so everything the user
// eventually fills in is optional. `ownerId` comes from the caller's identity.
export const collectionCreate = collectionBase
	.omit('ownerId', 'searchText', 'path', 'cardCount', 'modifiedAt')
	.partial()

// Keep `ownerId` unsettable,
// and modify `parentId` to be a three-state shape
// where 1. omit/undefined = leave alone 2. null = unset 3. id = reparent
export const collectionPatch = collectionBase
	.omit(
		'ownerId',
		'parentId',
		'searchText',
		'path',
		'cardCount',
		'modifiedAt',
	)
	.partial()
	.extend({
		parentId: v.optional(v.union(v.id('collections'), v.null())),
	})

export const collectionSearchResult = v.object({
	_id: v.id('collections'),
	title: v.string(),
	description: v.string(),
	pathTitles: v.array(v.string()), // the titles of the collection's path
})

export type Collection = Infer<typeof collectionRead>
export type CollectionListItem = Infer<typeof collectionListItem>
export type CollectionDetail = Infer<typeof collectionDetail>
export type CollectionCreate = Infer<typeof collectionCreate>
export type CollectionPatch = Infer<typeof collectionPatch>
export type CollectionSearchResult = Infer<typeof collectionSearchResult>
