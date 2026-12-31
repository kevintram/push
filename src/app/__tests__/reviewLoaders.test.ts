import { describe, expect, it, vi } from 'vitest'

import { Route as ReviewRoute } from '~/app/routes/review/route'
import { cardQueries } from '~/modules/reps/api/cardQueries'
import { dueQueries } from '~/modules/reps/api/dueQueries'
import { todayIso } from '~/utils/date'

describe('review queue loader', () => {
	it('preloads all review queues for the current day', async () => {
		const context = {
			queryClient: { ensureQueryData: vi.fn().mockResolvedValue([]) },
		}
		const loader = ReviewRoute.options.loader as unknown as (args: {
			context: typeof context
		}) => Promise<unknown>
		const today = todayIso()

		await loader({ context })

		expect(context.queryClient.ensureQueryData).toHaveBeenCalledTimes(4)
		expect(context.queryClient.ensureQueryData).toHaveBeenCalledWith(
			dueQueries.listDue(today),
		)
		expect(context.queryClient.ensureQueryData).toHaveBeenCalledWith(
			dueQueries.listNew(),
		)
		expect(context.queryClient.ensureQueryData).toHaveBeenCalledWith(
			dueQueries.listLate(today),
		)
		expect(context.queryClient.ensureQueryData).toHaveBeenCalledWith(
			cardQueries.listFlagged(),
		)
	})
})
