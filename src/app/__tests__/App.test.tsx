import type { Doc, Id } from '@convex/_generated/dataModel'
import type { Card } from '@convex/validators/cards'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConvexReactClient } from 'convex/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { collectionQueries } from '~/modules/collections/api/collectionQueries'
import { cardQueries } from '~/modules/reps/api/cardQueries'
import { dueQueries } from '~/modules/reps/api/dueQueries'
import { cardLinkOptions } from '~/modules/reps/utils/cardLinkOptions'
import { todayIso } from '~/utils/date'

import {
	card,
	cardId,
	collection,
	collectionId,
	renderRoute,
} from './renderRoute'

vi.mock('@clerk/react', () => ({
	SignInButton: ({ children }: { children: ReactNode }) => children,
	useClerk: () => ({ signOut: vi.fn() }),
	useUser: () => ({
		isLoaded: true,
		isSignedIn: true,
		user: {
			fullName: 'Test User',
			primaryEmailAddress: { emailAddress: 'test@example.com' },
		},
	}),
}))

// Keep Convex's data provider real while rendering the auth gate as signed in.
vi.mock('convex/react', async importOriginal => ({
	...(await importOriginal<typeof import('convex/react')>()),
	Authenticated: ({ children }: { children: ReactNode }) => children,
	AuthLoading: () => null,
	Unauthenticated: () => null,
	useConvexAuth: () => ({
		isAuthenticated: true,
		isLoading: false,
		isRefreshing: false,
	}),
}))

describe('v2 app setup', () => {
	beforeEach(() => {
		window.localStorage.clear()
	})

	it('redirects the index route to the due review page', async () => {
		const { router } = renderRoute('/')

		expect(
			await screen.findByRole(
				'heading',
				{ level: 1, name: 'Due' },
				{ timeout: 3000 },
			),
		).toBeInTheDocument()
		expect(router.state.location.pathname).toBe('/review/due')
	})

	it('renders the review route at its default due state', async () => {
		renderRoute('/review')

		expect(
			await screen.findByRole(
				'heading',
				{ level: 1, name: 'Due' },
				{ timeout: 3000 },
			),
		).toBeInTheDocument()
		expect(screen.getByText('All caught up')).toBeInTheDocument()
	})

	it('renders today’s due card', async () => {
		renderRoute('/review/due', {
			dueCards: [{ ...card, dueDate: todayIso() }],
		})

		expect(
			await screen.findByRole('button', {
				name: 'Select What problem do generics solve?',
			}),
		).toBeInTheDocument()
	})

	it('renders new cards without due-entry context', async () => {
		renderRoute('/review/new', { newCards: [card] })

		expect(
			await screen.findByRole('button', {
				name: 'Select What problem do generics solve?',
			}),
		).toBeInTheDocument()
	})

	it('renders flagged cards in the review workspace', async () => {
		const secondCard: Card = {
			...card,
			_id: 'second-card' as Id<'cards'>,
			flaggedAt: 1,
			prompt: 'Second prompt',
		}
		const firstCard: Card = {
			...card,
			_id: 'first-card' as Id<'cards'>,
			flaggedAt: 2,
			prompt: 'First prompt',
		}
		renderRoute('/review/flagged', {
			flaggedCards: [firstCard, secondCard],
		})

		expect(
			await screen.findByRole('region', {
				name: 'Flagged review workspace',
			}),
		).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'Select First prompt' }),
		).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'Select Second prompt' }),
		).toBeInTheDocument()
	})

	it('shows the flagged review workspace empty state', async () => {
		renderRoute('/review/flagged')

		expect(
			await screen.findByRole('region', {
				name: 'Flagged review workspace',
			}),
		).toBeInTheDocument()
		expect(screen.getByText('All caught up')).toBeInTheDocument()
	})

	it('redirects the legacy flagged route into Review', async () => {
		const { router } = renderRoute('/flagged')

		expect(
			await screen.findByRole('region', {
				name: 'Flagged review workspace',
			}),
		).toBeInTheDocument()
		expect(router.state.location.pathname).toBe('/review/flagged')
	})

	it('renders the selected card in the static review workspace', async () => {
		renderRoute('/review/new', { newCards: [card] })

		expect(
			await screen.findByRole('region', {
				name: 'New review workspace',
			}),
		).toBeInTheDocument()
		expect(
			await screen.findByDisplayValue('What problem do generics solve?'),
		).toBeInTheDocument()
		expect(
			screen.queryByRole('dialog', { name: 'Focus cards' }),
		).not.toBeInTheDocument()
		expect(
			screen.queryByRole('button', { name: 'Focus' }),
		).not.toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'Previous card' }),
		).toBeDisabled()
		expect(screen.getByRole('button', { name: 'Next card' })).toBeDisabled()
		expect(screen.getByLabelText('Card prompt')).not.toHaveAttribute(
			'readonly',
		)
		// A real anchor, so middle-click and open-in-new-tab still work.
		const openLink = screen.getByRole('link', {
			name: 'Open',
		})
		expect(openLink.tagName).toBe('A')
		expect(openLink).toHaveAttribute(
			'href',
			`/collection/${collectionId}?card=card-1`,
		)
		expect(screen.getByRole('form', { name: 'New rep' })).toBeVisible()
	})

	it('selects a card from the review sidebar without changing routes', async () => {
		const user = userEvent.setup()
		const secondCard: Card = {
			...card,
			_id: 'card-2' as Id<'cards'>,
			prompt: 'What is a discriminated union?',
		}
		const { router } = renderRoute('/review/new', {
			newCards: [card, secondCard],
		})

		const sidebar = await screen.findByRole('complementary', {
			name: 'Queue',
		})
		const firstCardButton = within(sidebar).getByRole('button', {
			name: 'Select What problem do generics solve?',
		})
		const secondCardButton = within(sidebar).getByRole('button', {
			name: 'Select What is a discriminated union?',
		})

		expect(firstCardButton).toHaveAttribute('aria-current', 'true')
		expect(secondCardButton).not.toHaveAttribute('aria-current')

		await user.click(secondCardButton)

		expect(
			await screen.findByDisplayValue('What is a discriminated union?'),
		).toBeInTheDocument()
		expect(secondCardButton).toHaveAttribute('aria-current', 'true')
		expect(firstCardButton).not.toHaveAttribute('aria-current')
		expect(router.state.location.pathname).toBe('/review/new')
	})

	it('keeps sidebar selection in sync with previous and next controls', async () => {
		const user = userEvent.setup()
		const secondCard: Card = {
			...card,
			_id: 'card-2' as Id<'cards'>,
			prompt: 'What is a discriminated union?',
		}
		const thirdCard: Card = {
			...card,
			_id: 'card-3' as Id<'cards'>,
			prompt: 'What is type narrowing?',
		}
		renderRoute('/review/new', {
			newCards: [card, secondCard, thirdCard],
		})

		const sidebar = await screen.findByRole('complementary', {
			name: 'Queue',
		})
		const firstCardButton = within(sidebar).getByRole('button', {
			name: 'Select What problem do generics solve?',
		})
		const secondCardButton = within(sidebar).getByRole('button', {
			name: 'Select What is a discriminated union?',
		})
		const thirdCardButton = within(sidebar).getByRole('button', {
			name: 'Select What is type narrowing?',
		})

		await user.click(screen.getByRole('button', { name: 'Next card' }))
		expect(secondCardButton).toHaveAttribute('aria-current', 'true')
		expect(firstCardButton).not.toHaveAttribute('aria-current')

		await user.click(screen.getByRole('button', { name: 'Next card' }))
		expect(thirdCardButton).toHaveAttribute('aria-current', 'true')

		await user.click(screen.getByRole('button', { name: 'Previous card' }))
		expect(secondCardButton).toHaveAttribute('aria-current', 'true')
	})

	it('does not select a review row when a nested card action is clicked', async () => {
		const user = userEvent.setup()
		const secondCard: Card = {
			...card,
			_id: 'card-2' as Id<'cards'>,
			prompt: 'What is a discriminated union?',
			flaggedAt: 1,
		}
		renderRoute('/review/new', { newCards: [card, secondCard] })

		const sidebar = await screen.findByRole('complementary', {
			name: 'Queue',
		})
		expect(
			within(sidebar).getByRole('button', {
				name: 'Select What problem do generics solve?',
			}),
		).toHaveAttribute('aria-current', 'true')
		const secondCardButton = within(sidebar).getByRole('button', {
			name: 'Select What is a discriminated union?',
		})

		await user.click(
			within(secondCardButton.closest('li')!).getByRole('button', {
				name: 'Unflag',
			}),
		)

		expect(
			within(sidebar).getByRole('button', {
				name: 'Select What problem do generics solve?',
			}),
		).toHaveAttribute('aria-current', 'true')
		expect(secondCardButton).not.toHaveAttribute('aria-current')
	})

	it('does not toggle or exit the static review workspace', async () => {
		const user = userEvent.setup()
		renderRoute('/review/new', { newCards: [card] })

		await screen.findByRole('region', { name: 'New review workspace' })
		await user.keyboard('f')

		expect(
			screen.getByRole('region', { name: 'New review workspace' }),
		).toBeInTheDocument()
		expect(
			screen.queryByRole('button', { name: 'Close' }),
		).not.toBeInTheDocument()
	})

	it('navigates the review queue with J and K', async () => {
		const user = userEvent.setup()
		const secondCard: Card = {
			...card,
			_id: 'card-2' as Id<'cards'>,
			prompt: 'What is a discriminated union?',
		}
		const thirdCard: Card = {
			...card,
			_id: 'card-3' as Id<'cards'>,
			prompt: 'What is type narrowing?',
		}
		renderRoute('/review/new', {
			newCards: [card, secondCard, thirdCard],
		})

		await screen.findByRole('button', { name: 'Next card' })
		const sidebar = screen.getByRole('complementary', { name: 'Queue' })
		const firstCardButton = within(sidebar).getByRole('button', {
			name: 'Select What problem do generics solve?',
		})
		const secondCardButton = within(sidebar).getByRole('button', {
			name: 'Select What is a discriminated union?',
		})
		const thirdCardButton = within(sidebar).getByRole('button', {
			name: 'Select What is type narrowing?',
		})
		await user.keyboard('j')
		expect(
			await screen.findByDisplayValue('What is a discriminated union?'),
		).toBeInTheDocument()
		expect(secondCardButton).toHaveAttribute('aria-current', 'true')

		await user.keyboard('k')
		expect(
			await screen.findByDisplayValue('What problem do generics solve?'),
		).toBeInTheDocument()
		expect(firstCardButton).toHaveAttribute('aria-current', 'true')

		await user.keyboard('jj')
		expect(
			await screen.findByDisplayValue('What is type narrowing?'),
		).toBeInTheDocument()
		expect(thirdCardButton).toHaveAttribute('aria-current', 'true')
	})

	it('leaves J to a card field being edited', async () => {
		const user = userEvent.setup()
		const secondCard: Card = {
			...card,
			_id: 'card-2' as Id<'cards'>,
			prompt: 'What is a discriminated union?',
		}
		renderRoute('/review/new', { newCards: [card, secondCard] })

		const prompt = await screen.findByLabelText('Card prompt')
		await user.click(prompt)
		fireEvent.keyDown(prompt, { key: 'j' })
		expect(
			screen.getByDisplayValue('What problem do generics solve?'),
		).toBeInTheDocument()
	})

	it('follows a breadcrumb directly from the static workspace', async () => {
		const user = userEvent.setup()
		const { router } = renderRoute('/review/new', { newCards: [card] })

		const workspace = await screen.findByRole('region', {
			name: 'New review workspace',
		})
		await user.click(
			within(workspace).getByRole('link', {
				name: 'Learning TypeScript',
			}),
		)

		await waitFor(() =>
			expect(router.state.location.pathname).toBe(
				`/collection/${collectionId}`,
			),
		)
	})

	it('keeps the selected card mounted in the static workspace', async () => {
		const user = userEvent.setup()
		const secondCard: Card = {
			...card,
			_id: 'card-2' as Id<'cards'>,
			prompt: 'What is a discriminated union?',
		}
		renderRoute('/review/new', { newCards: [card, secondCard] })

		await user.click(
			await screen.findByRole('button', { name: 'Next card' }),
		)
		expect(
			await screen.findByDisplayValue('What is a discriminated union?'),
		).toBeInTheDocument()

		await user.keyboard('f')
		expect(
			await screen.findByDisplayValue('What is a discriminated union?'),
		).toBeInTheDocument()
	})

	it('keeps the selected card stable as the review queue changes', async () => {
		const user = userEvent.setup()
		const secondCard: Card = {
			...card,
			_id: 'card-2' as Id<'cards'>,
			prompt: 'What is a discriminated union?',
		}
		const thirdCard: Card = {
			...card,
			_id: 'card-3' as Id<'cards'>,
			prompt: 'What is type narrowing?',
		}
		const { queryClient } = renderRoute('/review/new', {
			newCards: [card, secondCard, thirdCard],
		})

		await user.click(
			await screen.findByRole('button', { name: 'Next card' }),
		)

		act(() => {
			queryClient.setQueryData(dueQueries.listNew().queryKey, [
				secondCard,
				thirdCard,
			])
		})
		expect(
			await screen.findByDisplayValue('What is a discriminated union?'),
		).toBeInTheDocument()

		act(() => {
			queryClient.setQueryData(dueQueries.listNew().queryKey, [thirdCard])
		})
		expect(
			await screen.findByDisplayValue('What is type narrowing?'),
		).toBeInTheDocument()

		act(() => {
			queryClient.setQueryData(dueQueries.listNew().queryKey, [
				card,
				thirdCard,
			])
		})
		expect(
			await screen.findByDisplayValue('What is type narrowing?'),
		).toBeInTheDocument()
	})

	it('renders an empty static review workspace', async () => {
		const user = userEvent.setup()
		renderRoute('/review/new')

		expect(
			await screen.findByRole('region', { name: 'New review workspace' }),
		).toBeInTheDocument()
		expect(screen.getByText('All caught up')).toBeInTheDocument()

		await user.keyboard('f')
		expect(
			screen.queryByRole('dialog', { name: 'Focus cards' }),
		).not.toBeInTheDocument()
	})

	it('renders the /review/flagged route', async () => {
		renderRoute('/review/flagged')

		expect(
			await screen.findByRole('heading', { name: 'Flagged' }),
		).toBeInTheDocument()
	})

	it('toggles the sidebar presentation and opens the profile popover', async () => {
		const user = userEvent.setup()
		renderRoute('/review/flagged')

		await screen.findByRole('heading', { name: 'Flagged' })
		const primaryNavigation = screen.getByRole('navigation', {
			name: 'primary',
		})

		expect(
			within(primaryNavigation).getByRole('button', {
				name: 'Expand sidebar',
			}),
		).toBeEnabled()
		expect(
			within(primaryNavigation).getByRole('link', { name: 'Due' }),
		).toBeInTheDocument()
		expect(
			within(primaryNavigation).getByRole('link', { name: 'Flagged' }),
		).toBeInTheDocument()
		expect(
			within(primaryNavigation).getByRole('button', { name: 'Profile' }),
		).toBeInTheDocument()
		expect(
			within(primaryNavigation).queryByText('Collections'),
		).not.toBeInTheDocument()

		await user.click(
			within(primaryNavigation).getByRole('button', {
				name: 'Expand sidebar',
			}),
		)

		const expandedNavigation = screen.getByRole('navigation', {
			name: 'primary',
		})
		const collapseToggle = within(expandedNavigation).getByRole('button', {
			name: 'Collapse sidebar',
		})
		expect(collapseToggle).toHaveFocus()
		expect(
			within(expandedNavigation).getByRole('navigation', {
				name: 'Collection tree',
			}),
		).toBeInTheDocument()
		expect(window.localStorage.getItem('appSidebarExpanded')).toBe('true')

		await user.click(collapseToggle)

		expect(
			screen.getByRole('button', { name: 'Expand sidebar' }),
		).toHaveFocus()
		expect(
			screen.queryByRole('navigation', { name: 'Collection tree' }),
		).not.toBeInTheDocument()
	})

	it('opens search over the current page without navigating away', async () => {
		const user = userEvent.setup()
		renderRoute('/review/flagged')

		await screen.findByRole('heading', { name: 'Flagged' })
		await user.click(screen.getByRole('button', { name: 'Search' }))

		expect(
			await screen.findByRole('searchbox', {
				name: 'Search collections and cards',
			}),
		).toBeInTheDocument()
		// The page stays mounted behind the modal, so it is only
		// hidden from the accessibility tree rather than unmounted.
		expect(
			screen.getByRole('heading', { hidden: true, name: 'Flagged' }),
		).toBeInTheDocument()
	})

	it('opens search with the primary-modifier K shortcut', async () => {
		const user = userEvent.setup()
		renderRoute('/review/flagged')

		await screen.findByRole('heading', { name: 'Flagged' })
		await user.keyboard('{Control>}k{/Control}')

		expect(
			await screen.findByRole('searchbox', {
				name: 'Search collections and cards',
			}),
		).toBeInTheDocument()
		expect(
			screen.getByRole('heading', { hidden: true, name: 'Flagged' }),
		).toBeInTheDocument()
	})

	it.each(['/library', '/collection', '/settings'])(
		'renders the not found route at %s',
		async path => {
			renderRoute(path)

			expect(
				await screen.findByRole('heading', { name: 'Page not found' }),
			).toBeInTheDocument()
		},
	)

	it('renders a collection breadcrumb through its ancestors', async () => {
		const root: Doc<'collections'> = {
			...collection,
			_id: 'collection-root' as Id<'collections'>,
			title: 'Programming',
		}
		const parent: Doc<'collections'> = {
			...collection,
			_id: 'collection-parent' as Id<'collections'>,
			parentId: root._id,
			title: 'Languages',
		}

		renderRoute(`/collection/${collectionId}`, {
			ancestors: [root, parent],
		})

		const breadcrumb = await screen.findByRole('navigation', {
			name: 'Collection path',
		})
		const links = within(breadcrumb).getAllByRole('link')
		expect(links.map(link => link.textContent)).toEqual([
			'Programming',
			'Languages',
		])
		expect(links[0]).toHaveAttribute('href', `/collection/${root._id}`)
		expect(links[1]).toHaveAttribute('href', `/collection/${parent._id}`)
		expect(
			within(breadcrumb).getByText('Learning TypeScript'),
		).toHaveAttribute('aria-current', 'page')
	})

	it('lists only direct children in the subcollections panel', async () => {
		const child: Doc<'collections'> = {
			...collection,
			_id: 'collection-child' as Id<'collections'>,
			parentId: collectionId,
			title: 'Generics',
		}
		const unrelated: Doc<'collections'> = {
			...collection,
			_id: 'collection-unrelated' as Id<'collections'>,
			title: 'Unrelated',
		}

		renderRoute(`/collection/${collectionId}`, {
			collections: [child, unrelated],
		})

		const panel = await screen.findByRole('region', {
			name: 'Subcollections',
		})
		expect(
			within(panel).getByRole('link', { name: 'Generics' }),
		).toHaveAttribute('href', `/collection/${child._id}`)
		expect(
			within(panel).queryByRole('link', { name: 'Unrelated' }),
		).not.toBeInTheDocument()
	})

	it('groups collection cards under their sections, unsectioned cards first', async () => {
		const sectionId = 'section-1' as Id<'sections'>
		const section: Doc<'sections'> = {
			_id: sectionId,
			_creationTime: 0,
			collectionId,
			ownerId: 'user-1',
			title: 'Type parameters',
		}
		const emptySection: Doc<'sections'> = {
			...section,
			_id: 'section-2' as Id<'sections'>,
			title: '',
		}
		const sectionedCard: Card = {
			...card,
			_id: 'card-sectioned' as Id<'cards'>,
			prompt: 'What does a constraint do?',
			sectionId,
		}

		renderRoute(`/collection/${collectionId}`, {
			collectionCards: [sectionedCard, card],
			sections: [section, emptySection],
		})

		await screen.findByRole('button', { name: card.prompt })
		const outline = [
			...document.querySelectorAll('[data-card-id], [data-section-id]'),
		].map(item => item.textContent)
		expect(outline).toEqual([
			card.prompt,
			'Type parameters',
			sectionedCard.prompt,
			'Untitled section',
		])
		expect(
			screen.getByRole('button', { name: 'Add to Type parameters' }),
		).toBeInTheDocument()
		expect(
			screen.getAllByRole('button', { name: 'Section actions' }),
		).toHaveLength(2)
	})

	describe('collection selection', () => {
		const section: Doc<'sections'> = {
			_id: 'section-1' as Id<'sections'>,
			_creationTime: 0,
			collectionId,
			ownerId: 'user-1',
			title: 'Type parameters',
			rank: 'a0',
		}
		const secondCard: Card = {
			...card,
			_id: 'card-2' as Id<'cards'>,
			_creationTime: 1,
			prompt: 'What is a type parameter?',
			rank: 'a1',
		}
		const firstCard: Card = { ...card, rank: 'a0' }

		function renderCollection() {
			const mutation = vi
				.spyOn(ConvexReactClient.prototype, 'mutation')
				.mockResolvedValue(null)
			const rendered = renderRoute(`/collection/${collectionId}`, {
				collectionCards: [firstCard, secondCard],
				sections: [section],
			})
			return { ...rendered, mutation }
		}

		afterEach(() => {
			vi.restoreAllMocks()
		})

		it('edits a card in place on double click, saving and staying selected on Escape', async () => {
			const user = userEvent.setup()
			const { router, mutation } = renderCollection()
			const prompt = await screen.findByRole('button', {
				name: firstCard.prompt,
			})

			await user.click(prompt)
			expect(prompt).toHaveFocus()
			expect(
				screen.queryByRole('textbox', { name: 'Card prompt' }),
			).not.toBeInTheDocument()

			await user.dblClick(
				screen.getAllByText(firstCard.answer)[0] as HTMLElement,
			)
			const answer = screen.getByRole('textbox', { name: 'Card answer' })
			expect(answer).toHaveFocus()
			expect(answer).toHaveProperty(
				'selectionStart',
				firstCard.answer.length,
			)
			// The keys belong to the text now.
			expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()

			await user.type(answer, ' Really.')
			// Dragging over the text can end anywhere on the page.
			fireEvent.click(document.body)
			await user.keyboard('{Escape}')
			expect(mutation).toHaveBeenCalledWith(
				expect.anything(),
				{ cardId, answer: `${firstCard.answer} Really.` },
				expect.anything(),
			)
			expect(
				screen.getByRole('button', { name: firstCard.prompt }),
			).toHaveFocus()
			expect(screen.getByRole('toolbar')).toHaveTextContent('1 card')
			expect(router.state.location.pathname).toBe(
				`/collection/${collectionId}`,
			)
		})

		it('keeps editing from prompt to answer, and stops once focus leaves both', async () => {
			const user = userEvent.setup()
			renderCollection()
			await user.dblClick(
				await screen.findByRole('button', { name: firstCard.prompt }),
			)
			expect(
				screen.getByRole('textbox', { name: 'Card prompt' }),
			).toHaveFocus()

			await user.tab()
			expect(
				screen.getByRole('textbox', { name: 'Card answer' }),
			).toHaveFocus()

			const second = screen.getByRole('button', {
				name: secondCard.prompt,
			})
			await user.pointer({ keys: '[MouseLeft>]', target: second })
			expect(
				screen.queryByRole('textbox', { name: 'Card answer' }),
			).not.toBeInTheDocument()
			// The first card doesn't flash as selected before the second is.
			expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()

			await user.pointer({ keys: '[/MouseLeft]', target: second })
			expect(second).toHaveFocus()
			expect(screen.getByRole('toolbar')).toHaveTextContent('1 card')
		})

		it('selects and scrolls to the card in the address, each time its link is followed', async () => {
			const user = userEvent.setup()
			const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
			const { router } = renderRoute(
				`/collection/${collectionId}?card=${secondCard._id}`,
				{ collectionCards: [firstCard, secondCard] },
			)
			const linked = await screen.findByRole('button', {
				name: secondCard.prompt,
			})
			expect(linked).toHaveFocus()
			expect(scrollIntoView.mock.contexts.at(-1)).toBe(linked)
			expect(
				screen.queryByRole('textbox', { name: 'Card prompt' }),
			).not.toBeInTheDocument()

			// The address only sets where the selection starts.
			const first = screen.getByRole('button', { name: firstCard.prompt })
			await user.click(first)
			expect(first).toHaveFocus()

			scrollIntoView.mockClear()
			await act(() => router.navigate(cardLinkOptions(secondCard)))
			expect(linked).toHaveFocus()
			expect(scrollIntoView.mock.contexts.at(-1)).toBe(linked)

			// Reloading the page's data is not following the link.
			await user.click(first)
			await act(() => router.invalidate())
			expect(first).toHaveFocus()
		})

		it('shows a searched card over the scroll position and focus the page would restore', async () => {
			const user = userEvent.setup()
			const { queryClient } = renderCollection()
			await screen.findByRole('button', { name: secondCard.prompt })
			queryClient.setQueryData(cardQueries.search('second').queryKey, [
				{
					_id: secondCard._id,
					collectionId,
					pathTitles: [collection.title],
					prompt: 'Found card',
					answer: '',
				},
			])
			queryClient.setQueryData(
				collectionQueries.search('second').queryKey,
				[],
			)

			const page = screen.getByRole('main')
			vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(
				() => {
					page.scrollTop = 100
				},
			)
			page.scrollTop = 500
			fireEvent.scroll(page)

			await user.click(screen.getByRole('button', { name: 'Search' }))
			await user.type(await screen.findByRole('searchbox'), 'second')
			await user.click(
				await screen.findByRole('link', { name: /Found card/ }),
			)

			await waitFor(() =>
				expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
			)
			expect(
				screen.getByRole('button', { name: secondCard.prompt }),
			).toHaveFocus()
			expect(page.scrollTop).toBe(100)

			await user.click(
				screen.getByRole('button', { name: 'Expand sidebar' }),
			)
			expect(
				await screen.findByRole('link', {
					name: collection.title,
					current: 'page',
				}),
			).toBeInTheDocument()
		})

		it('discards a new card left blank, but keeps one with text and an old one cleared', async () => {
			const user = userEvent.setup()
			const mutation = vi.spyOn(ConvexReactClient.prototype, 'mutation')
			// The new card resolves to a blank one the cache already holds.
			mutation.mockResolvedValue(secondCard._id)
			renderRoute(`/collection/${collectionId}`, {
				collectionCards: [
					firstCard,
					{ ...secondCard, prompt: '', answer: '' },
				],
			})
			const calls = () => mutation.mock.calls.map(([, args]) => args)
			const add = async () => {
				await user.click(
					screen.getByRole('button', { name: 'Add to cards' }),
				)
				await user.click(
					await screen.findByRole('menuitem', { name: 'Card' }),
				)
				await waitFor(() =>
					expect(
						screen.getByRole('textbox', { name: 'Card prompt' }),
					).toHaveFocus(),
				)
			}
			await screen.findByRole('button', { name: firstCard.prompt })

			await add()
			await user.keyboard('Text{Escape}')
			expect(calls()).toEqual([
				{ collectionId },
				{ cardId: secondCard._id, prompt: 'Text' },
			])

			await user.dblClick(
				screen.getByRole('button', { name: firstCard.prompt }),
			)
			await user.clear(
				screen.getByRole('textbox', { name: 'Card prompt' }),
			)
			await user.clear(
				screen.getByRole('textbox', { name: 'Card answer' }),
			)
			await user.keyboard('{Escape}')
			expect(calls()).not.toContainEqual({ cardIds: [cardId] })

			mutation.mockClear()
			await add()
			await user.keyboard(' {Escape}')
			// Saved before it is deleted, not after, which would fail.
			expect(calls()).toEqual([
				{ collectionId },
				{ cardId: secondCard._id, prompt: ' ' },
				{ cardIds: [secondCard._id] },
			])
			// The card above takes the selection, not the deleted one.
			await waitFor(() =>
				expect(
					screen.getByRole('button', { name: firstCard.prompt }),
				).toHaveFocus(),
			)
			expect(screen.getByRole('toolbar')).toHaveTextContent('1 card')
		})

		it('moves the selected card with Mod+arrows, across into a section', async () => {
			const user = userEvent.setup()
			const { mutation } = renderCollection()
			await user.click(
				await screen.findByRole('button', {
					name: firstCard.prompt,
				}),
			)

			await user.keyboard('{Control>}{ArrowDown}{/Control}')
			expect(mutation).toHaveBeenLastCalledWith(
				expect.anything(),
				{ cardIds: [cardId], sectionId: null, afterId: secondCard._id },
				expect.anything(),
			)

			// The selection moves to the second card, the bottom of its list,
			// and from there down crosses into the section below.
			await user.keyboard('{ArrowDown}')
			expect(
				screen.getByRole('button', { name: secondCard.prompt }),
			).toHaveFocus()
			await user.keyboard('{Control>}{ArrowDown}{/Control}')
			expect(mutation).toHaveBeenLastCalledWith(
				expect.anything(),
				{
					cardIds: [secondCard._id],
					sectionId: section._id,
					afterId: null,
				},
				expect.anything(),
			)
		})

		it('selects several items with Shift and Mod, and moves cards as one run', async () => {
			const user = userEvent.setup()
			const { mutation } = renderCollection()
			const first = await screen.findByRole('button', {
				name: firstCard.prompt,
			})
			const second = screen.getByRole('button', {
				name: secondCard.prompt,
			})

			await user.click(first)
			expect(screen.getByRole('toolbar')).toHaveTextContent('1 card')
			await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
			expect(second).toHaveFocus()
			// Clicks on the action bar itself keep the selection.
			await user.click(screen.getByText('2 cards'))
			expect(screen.getByRole('toolbar')).toHaveTextContent('2 cards')
			await user.keyboard('{Control>}{ArrowDown}{/Control}')
			expect(mutation).toHaveBeenLastCalledWith(
				expect.anything(),
				{
					cardIds: [firstCard._id, secondCard._id],
					sectionId: section._id,
					afterId: null,
				},
				expect.anything(),
			)

			// Mod-click takes the first card back out, leaving the second.
			await user.keyboard('{Control>}')
			await user.click(first)
			await user.keyboard('{/Control}')
			await user.keyboard('{Control>}{ArrowUp}{/Control}')
			expect(mutation).toHaveBeenLastCalledWith(
				expect.anything(),
				{ cardIds: [secondCard._id], sectionId: null, afterId: null },
				expect.anything(),
			)

			// Shift-click selects the range from the anchor.
			await user.click(first)
			await user.keyboard('{Shift>}')
			await user.click(second)
			await user.keyboard('{/Shift}')
			await user.keyboard('{Control>}{ArrowDown}{/Control}')
			expect(mutation).toHaveBeenLastCalledWith(
				expect.anything(),
				{
					cardIds: [firstCard._id, secondCard._id],
					sectionId: section._id,
					afterId: null,
				},
				expect.anything(),
			)

			// Extending past the cards takes in the section header below. A
			// selection of sections and cards has nowhere to move.
			await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
			expect(screen.getByRole('toolbar')).toHaveTextContent(
				'1 section, 2 cards',
			)
			const calls = mutation.mock.calls.length
			await user.keyboard('{Control>}{ArrowDown}{/Control}')
			expect(mutation).toHaveBeenCalledTimes(calls)

			await user.keyboard('{Escape}')
			expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
		})

		it('starts a selection with the arrows: down at the first item, up at the last', async () => {
			const user = userEvent.setup()
			renderCollection()
			const first = await screen.findByRole('button', {
				name: firstCard.prompt,
			})

			// Arrows typed in a field keep moving its caret.
			await user.click(
				screen.getByRole('textbox', { name: 'Collection description' }),
			)
			await user.keyboard('{ArrowDown}')
			expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()

			// Focus on another control, like the sidebar link that opened the
			// page, moves to the selected item.
			screen.getByRole('link', { name: 'Due' }).focus()
			await user.keyboard('{ArrowDown}')
			expect(first).toHaveFocus()
			expect(screen.getByRole('toolbar')).toHaveTextContent('1 card')

			await user.keyboard('{Escape}')
			await user.keyboard('{ArrowUp}')
			const items = document.querySelectorAll(
				'[data-card-id], [data-section-id]',
			)
			expect(items[items.length - 1]).toHaveFocus()
		})

		it('selects everything with Mod+A, but leaves it to a field', async () => {
			const user = userEvent.setup()
			renderCollection()
			const first = await screen.findByRole('button', {
				name: firstCard.prompt,
			})

			await user.click(
				screen.getByRole('textbox', { name: 'Collection description' }),
			)
			await user.keyboard('{Control>}a{/Control}')
			expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()

			screen.getByRole('link', { name: 'Due' }).focus()
			await user.keyboard('{Control>}a{/Control}')
			expect(screen.getByRole('toolbar')).toHaveTextContent(
				'1 section, 2 cards',
			)
			// Focus stays at the top rather than jumping to the last item.
			expect(first).toHaveFocus()
		})

		it('edits the selected card with Enter, and clears the selection with Escape or an empty click', async () => {
			const user = userEvent.setup()
			const { mutation } = renderCollection()
			await user.click(
				await screen.findByRole('button', {
					name: secondCard.prompt,
				}),
			)

			await user.keyboard('{Escape}')
			await user.keyboard('{Control>}{ArrowUp}{/Control}')
			expect(mutation).not.toHaveBeenCalled()

			// So does a click on empty page space.
			await user.click(
				screen.getByRole('button', { name: secondCard.prompt }),
			)
			await user.click(screen.getByText('Subcollections'))
			await user.keyboard('{Control>}{ArrowUp}{/Control}')
			expect(mutation).not.toHaveBeenCalled()

			await user.click(
				screen.getByRole('button', { name: secondCard.prompt }),
			)
			await user.keyboard('{Enter}')
			const prompt = screen.getByRole('textbox', { name: 'Card prompt' })
			expect(prompt).toHaveFocus()
			// The Enter that started editing isn't typed.
			expect(prompt).toHaveValue(secondCard.prompt)
		})

		it('selects a section on click, moves it, and renames it on double click or Enter', async () => {
			const user = userEvent.setup()
			const { mutation } = renderCollection()
			const title = await screen.findByRole('button', {
				name: 'Type parameters',
			})

			// A screen reader activates the title with a click that has no
			// mouse details; it selects, like a mouse click.
			fireEvent.click(title)
			expect(
				screen.getByRole('toolbar', { name: 'Selection actions' }),
			).toBeInTheDocument()
			expect(
				screen.queryByRole('textbox', { name: 'Section title' }),
			).not.toBeInTheDocument()

			await user.click(title)
			await user.keyboard('{Control>}{ArrowUp}{/Control}')
			// The only section is already first.
			expect(mutation).not.toHaveBeenCalled()

			await user.keyboard('{Enter}')
			const field = screen.getByRole('textbox', { name: 'Section title' })
			expect(field).toHaveFocus()
			expect(field).toHaveValue('Type parameters')

			// Arrows keep moving the caret while renaming.
			await user.keyboard('{Control>}{ArrowUp}{/Control}{Escape}')
			expect(mutation).not.toHaveBeenCalled()
			expect(
				screen.queryByRole('textbox', { name: 'Section title' }),
			).not.toBeInTheDocument()

			await user.dblClick(
				screen.getByRole('button', { name: 'Type parameters' }),
			)
			expect(
				screen.getByRole('textbox', { name: 'Section title' }),
			).toHaveFocus()
		})
	})

	it('renders the shared error page when a collection does not exist', async () => {
		renderRoute(`/collection/${collectionId}`, {
			missingCollection: true,
		})

		expect(
			await screen.findByRole('heading', {
				name: 'Something went wrong',
			}),
		).toBeInTheDocument()
		expect(screen.getByText('Collection not found')).toBeInTheDocument()
	})

	it('renders a card at its standalone route', async () => {
		const root: Doc<'collections'> = {
			...collection,
			_id: 'collection-root' as Id<'collections'>,
			title: 'Programming',
		}

		renderRoute(`/cards/${cardId}`, { ancestors: [root] })

		const prompt = await screen.findByLabelText('Card prompt')
		expect(prompt).toHaveValue('What problem do generics solve?')
		expect(prompt).toHaveAttribute('placeholder', 'Prompt')
		expect(screen.getByLabelText('Card answer')).toHaveAttribute(
			'placeholder',
			'Answer',
		)
		const breadcrumb = screen.getByRole('navigation', {
			name: 'Collection path',
		})
		const links = within(breadcrumb).getAllByRole('link')
		expect(links.map(link => link.textContent)).toEqual([
			'Programming',
			'Learning TypeScript',
		])
		expect(links[0]).toHaveAttribute('href', `/collection/${root._id}`)
		expect(links[1]).toHaveAttribute('href', `/collection/${collectionId}`)
		expect(
			within(breadcrumb).getByText('What problem do generics solve?'),
		).toHaveAttribute('aria-current', 'page')
		expect(
			screen.queryByRole('navigation', { name: 'Collection tree' }),
		).not.toBeInTheDocument()
	})

	it('renders the shared error page when a card does not exist', async () => {
		renderRoute(`/cards/${cardId}`, {
			missingCard: true,
		})

		expect(
			await screen.findByRole('heading', {
				name: 'Something went wrong',
			}),
		).toBeInTheDocument()
		expect(screen.getByText('Card not found')).toBeInTheDocument()
	})

	it('renders review history under the standalone card route', async () => {
		const { router } = renderRoute(`/cards/${cardId}/reps`)

		expect(
			await screen.findAllByText('Correctly described generics.'),
		).not.toHaveLength(0)
		const sidebar = screen.getByRole('complementary', {
			name: 'Card details',
		})
		expect(
			within(sidebar).getByRole('region', { name: 'Properties' }),
		).toBeInTheDocument()
		expect(
			within(sidebar).queryByRole('region', { name: 'Reps' }),
		).not.toBeInTheDocument()
		expect(
			screen.queryByRole('button', { name: 'New rep' }),
		).not.toBeInTheDocument()
		expect(screen.getByRole('tab', { name: 'Reps' })).toHaveAttribute(
			'aria-selected',
			'true',
		)
		expect(router.state.location.pathname).toBe(`/cards/${cardId}/reps`)
	})

	it('renders history in the Overview sidebar', async () => {
		renderRoute(`/cards/${cardId}`)

		const sidebar = await screen.findByRole('complementary', {
			name: 'Card details',
		})
		expect(
			within(sidebar).getByRole('region', { name: 'Properties' }),
		).toBeInTheDocument()
		expect(
			screen.queryByRole('button', { name: 'New rep' }),
		).not.toBeInTheDocument()
		expect(
			within(sidebar).getByRole('region', { name: 'Reps' }),
		).toBeInTheDocument()
	})

	it('updates the standalone URL when changing card tabs', async () => {
		const user = userEvent.setup()
		const { router } = renderRoute(`/cards/${cardId}`)
		const reviewsTab = await screen.findByRole('tab', { name: 'Reps' })

		expect(reviewsTab.tagName).toBe('A')
		expect(reviewsTab).toHaveAttribute('href', `/cards/${cardId}/reps`)
		await user.click(reviewsTab)

		await waitFor(() =>
			expect(router.state.location.pathname).toBe(
				`/cards/${cardId}/reps`,
			),
		)
		expect(screen.getByRole('tab', { name: 'Reps' })).toHaveAttribute(
			'aria-selected',
			'true',
		)
	})

	it('renders the not found route', async () => {
		renderRoute('/missing')

		expect(
			await screen.findByRole('heading', { name: 'Page not found' }),
		).toBeInTheDocument()
	})
})
