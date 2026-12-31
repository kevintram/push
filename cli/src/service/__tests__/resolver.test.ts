import { describe, expect, it } from 'vitest'

import type { Id } from '../../../../convex/_generated/dataModel'
import type { CollectionListItem } from '../../../../convex/validators/collections'
import { resolveCollection } from '../resolver'

function col(
	id: string,
	title: string,
	parentId?: string,
	path: Array<string> = [],
): CollectionListItem {
	return {
		_id: id as Id<'collections'>,
		_creationTime: 1,
		ownerId: 'user_1',
		title,
		description: '',
		searchText: title,
		...(parentId !== undefined && {
			parentId: parentId as Id<'collections'>,
		}),
		path: path as Array<Id<'collections'>>,
		totalCardCount: 0,
		modifiedAt: 1,
	}
}

describe('resolveCollection', () => {
	const rootA = col('c_a', 'Science')
	const rootB = col('c_b', 'History')
	const childA = col('c_a1', 'Notes', 'c_a', ['c_a'])
	const childB = col('c_b1', 'Notes', 'c_b', ['c_b'])
	const all = [rootA, rootB, childA, childB]

	it('resolves by id or unique title', () => {
		expect(resolveCollection(all, 'c_a1')._id).toBe('c_a1')
		expect(resolveCollection(all, 'Science')._id).toBe('c_a')
	})

	it('lists full paths when titles are ambiguous and narrows with --in', () => {
		expect(() => resolveCollection(all, 'Notes')).toThrow(
			/Science \/ Notes[\s\S]*History \/ Notes/,
		)
		expect(resolveCollection(all, 'Notes', 'History')._id).toBe('c_b1')
	})

	it('throws not_found for unknown collections', () => {
		expect(() => resolveCollection(all, 'Missing')).toThrow(
			/Collection not found/,
		)
	})
})
