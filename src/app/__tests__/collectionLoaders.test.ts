import type { Id } from '@convex/_generated/dataModel'
import { describe, expect, it, vi } from 'vitest'

import { Route as CollectionRoute } from '~/app/routes/collection/$collectionId'
import { collectionQueries } from '~/modules/collections/api/collectionQueries'
import { sectionQueries } from '~/modules/collections/api/sectionQueries'
import { cardQueries } from '~/modules/reps/api/cardQueries'

describe('collection loader', () => {
	it('warms collection children, detail, sections, and cards', async () => {
		const context = {
			queryClient: { ensureQueryData: vi.fn().mockResolvedValue([]) },
		}
		const loader = CollectionRoute.options.loader as unknown as (args: {
			context: typeof context
			params: { collectionId: Id<'collections'> }
		}) => Promise<unknown>
		const collectionId = 'collection-1' as Id<'collections'>

		await loader({ context, params: { collectionId } })

		expect(context.queryClient.ensureQueryData).toHaveBeenCalledTimes(4)
		expect(context.queryClient.ensureQueryData).toHaveBeenCalledWith(
			collectionQueries.children(collectionId),
		)
		expect(context.queryClient.ensureQueryData).toHaveBeenCalledWith(
			collectionQueries.detail(collectionId, { expandPath: true }),
		)
		expect(context.queryClient.ensureQueryData).toHaveBeenCalledWith(
			sectionQueries.listByCollection(collectionId),
		)
		expect(context.queryClient.ensureQueryData).toHaveBeenCalledWith(
			cardQueries.listByCollection(collectionId),
		)
	})
})
