import { useSuspenseQuery } from '@tanstack/react-query'

import { useToday } from '~/hooks/useToday'
import { dueQueries } from '~/modules/reps/api/dueQueries'
import { ReviewQueueWorkspace } from '~/modules/reps/components/review-queue/ReviewQueueWorkspace'

export function ReviewNewPage() {
	const today = useToday()
	const { data: cards } = useSuspenseQuery(dueQueries.listNew())

	return <ReviewQueueWorkspace cards={cards} title='New' today={today} />
}
