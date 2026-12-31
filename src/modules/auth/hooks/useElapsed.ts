import { useEffect, useState } from 'react'

/** Turns true once `isRunning` has held for `ms`. Stopping starts it over. */
export function useElapsed(ms: number, isRunning = true) {
	const [hasElapsed, setHasElapsed] = useState(false)

	useEffect(() => {
		if (!isRunning) return

		const timeout = setTimeout(() => setHasElapsed(true), ms)

		return () => {
			clearTimeout(timeout)
			setHasElapsed(false)
		}
	}, [isRunning, ms])

	return hasElapsed
}
