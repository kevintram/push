import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { Rep } from '../../types/rep.types'
import { useRepActions } from '../useRepActions'

const updateMutate = vi.fn()
const deleteMutate = vi.fn()

vi.mock('../../api/repQueries', () => ({
	useUpdateRep: () => ({ mutate: updateMutate }),
	useDeleteRep: () => ({ isPending: false, mutate: deleteMutate }),
}))

const rep: Rep = {
	_id: 'rep-1' as Rep['_id'],
	_creationTime: 0,
	cardId: 'card-1' as Rep['cardId'],
	date: '2026-08-08',
	description: '',
	notes: '',
	ownerId: 'user-1',
	rating: 'good',
}

describe('useRepActions', () => {
	it('re-rates without touching the completion day', () => {
		const { result } = renderHook(() => useRepActions(rep))

		act(() => result.current.setRating('easy'))
		expect(updateMutate).toHaveBeenLastCalledWith({
			rating: 'easy',
			repId: rep._id,
		})
	})

	it('moves the completion day without touching the rating', () => {
		const { result } = renderHook(() => useRepActions(rep))

		act(() => result.current.setDate('2026-08-07'))
		expect(updateMutate).toHaveBeenLastCalledWith({
			date: '2026-08-07',
			repId: rep._id,
		})
	})
})
