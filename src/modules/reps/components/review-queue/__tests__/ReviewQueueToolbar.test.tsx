import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ReviewQueueToolbar } from '../ReviewQueueToolbar'

describe('ReviewQueueToolbar', () => {
	it('exposes the queue state and controls the sidebar accessibly', () => {
		const view = render(
			<ReviewQueueToolbar
				title='Due'
				count={2}
				canGoPrevious={false}
				canGoNext
				queueSidebarOpen
				onPrevious={() => {}}
				onNext={() => {}}
				onQueueSidebarToggle={() => {}}
			/>,
		)

		const toggle = screen.getByRole('button', {
			name: 'Close queue',
		})
		expect(toggle).toHaveAttribute('aria-expanded', 'true')
		expect(toggle).toHaveAttribute('aria-controls', 'review-queue-sidebar')

		view.rerender(
			<ReviewQueueToolbar
				title='Due'
				count={2}
				canGoPrevious={false}
				canGoNext
				queueSidebarOpen={false}
				onPrevious={() => {}}
				onNext={() => {}}
				onQueueSidebarToggle={() => {}}
			/>,
		)

		const closedToggle = screen.getByRole('button', {
			name: 'Open queue',
		})
		expect(closedToggle).toHaveAttribute('aria-expanded', 'false')
		expect(closedToggle).toHaveAttribute(
			'aria-controls',
			'review-queue-sidebar',
		)
		view.unmount()
	})
})
