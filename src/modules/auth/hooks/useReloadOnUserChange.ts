import { useEffect, useState } from 'react'

/**
 * Reloads the page when a different user signs in, including from another tab.
 * The query cache, router and toasts all outlive a session, and a reload drops
 * them together. Returns whether a reload is on its way, so nothing renders
 * the last user's data in the meantime.
 */
export function useReloadOnUserChange(userId: string | null | undefined) {
	const [pageUserId, setPageUserId] = useState(userId)
	if (userId && !pageUserId) setPageUserId(userId)

	const isReloading = Boolean(userId && pageUserId && userId !== pageUserId)

	useEffect(() => {
		if (isReloading) window.location.reload()
	}, [isReloading])

	return isReloading
}
