import type { Id } from '@convex/_generated/dataModel'
import type {
	Collection,
	CollectionDetail,
} from '@convex/validators/collections'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { RepDialogBreadcrumbs } from '../RepDialogBreadcrumbs'

vi.mock('@tanstack/react-router', () => ({
	Link: ({
		children,
		params: _params,
		to,
		...props
	}: {
		children?: ReactNode
		params?: unknown
		to?: string
	}) => (
		<a href={to ?? '#'} {...props}>
			{children}
		</a>
	),
}))

function collection(id: string, title = id): Collection {
	return {
		_id: id as Id<'collections'>,
		_creationTime: 0,
		title,
		description: '',
		ownerId: 'owner',
		path: [],
		searchText: title,
	}
}

function collectionDetail(ids: Array<string>): CollectionDetail {
	return {
		...collection(ids.at(-1)!),
		path: ids.slice(0, -1).map(id => collection(id)),
	}
}

function renderBreadcrumbs(
	collection: CollectionDetail | undefined,
	onNavigate = vi.fn(),
) {
	return render(
		<RepDialogBreadcrumbs
			card={undefined}
			cardId={'card' as Id<'cards'>}
			collection={collection}
			onNavigate={onNavigate}
		/>,
	)
}

// Reads the trail as labels, with `/` for separators and `…` for the overflow
// menu, so separator placement is asserted alongside the items.
function trail() {
	const list = screen
		.getByRole('navigation', { name: 'Collection path' })
		.querySelector('[data-slot="breadcrumb-list"]')!
	return Array.from(list.children, item => {
		if (item.getAttribute('data-slot') === 'breadcrumb-separator') {
			return '/'
		}
		return item.querySelector('[data-slot="breadcrumb-ellipsis"]')
			? '…'
			: item.textContent
	})
}

describe('RepDialogBreadcrumbs', () => {
	it.each([
		{
			name: 'no collection',
			ids: undefined,
			expected: ['Card'],
		},
		{
			name: 'one collection',
			ids: ['collection'],
			expected: ['collection', '/', 'Card'],
		},
		{
			name: 'a collapsed path',
			ids: ['root', 'grandparent', 'ancestor', 'collection'],
			expected: ['root', '/', '…', '/', 'collection', '/', 'Card'],
		},
	])('ends the trail with the card for $name', ({ ids, expected }) => {
		renderBreadcrumbs(ids && collectionDetail(ids))

		expect(trail()).toEqual(expected)
	})

	it('shows only the card on a narrow screen', () => {
		vi.spyOn(window, 'matchMedia').mockReturnValue({
			matches: true,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		} as unknown as MediaQueryList)
		const onNavigate = vi.fn()
		renderBreadcrumbs(collectionDetail(['collection']), onNavigate)

		expect(screen.getAllByRole('link')).toHaveLength(1)
		fireEvent.click(screen.getByRole('link', { name: 'Card' }))
		expect(onNavigate).toHaveBeenCalledOnce()
		vi.restoreAllMocks()
	})

	it('calls onNavigate from every link, including hidden collections', () => {
		const onNavigate = vi.fn()
		renderBreadcrumbs(
			collectionDetail(['root', 'grandparent', 'ancestor', 'collection']),
			onNavigate,
		)

		for (const label of ['root', 'collection', 'Card']) {
			fireEvent.click(screen.getByRole('link', { name: label }))
		}
		fireEvent.click(
			screen.getByRole('button', { name: 'Show hidden collections' }),
		)
		fireEvent.click(screen.getByRole('menuitem', { name: 'ancestor' }))

		expect(onNavigate).toHaveBeenCalledTimes(4)
	})
})
