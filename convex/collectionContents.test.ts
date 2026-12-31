import { convexTest } from 'convex-test'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api, internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import schema from './schema'
import { modules } from './test.setup'

const CREATED = new Date('2026-01-01T12:00:00Z').getTime()
const LATER = CREATED + 60_000

/** Every function that changes what is directly inside a collection. */
describe('collection card counts and modified dates', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		vi.setSystemTime(CREATED)
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	/** Languages holds Spanish and French. Spanish has two cards and a section with one. */
	async function setUp() {
		const t = convexTest(schema, modules)
		const user = t.withIdentity({ subject: 'user-a' })
		const languages = await user.mutation(api.collections.create, {
			title: 'Languages',
		})
		const spanish = await user.mutation(api.collections.create, {
			title: 'Spanish',
			parentId: languages,
		})
		const french = await user.mutation(api.collections.create, {
			title: 'French',
			parentId: languages,
		})
		const section = await user.mutation(api.sections.create, {
			collectionId: spanish,
			afterId: null,
			title: 'Verbs',
		})
		const hola = await user.mutation(api.cards.create, {
			collectionId: spanish,
			prompt: 'hola',
		})
		const adios = await user.mutation(api.cards.create, {
			collectionId: spanish,
			prompt: 'adios',
		})
		const hablar = await user.mutation(api.cards.create, {
			collectionId: spanish,
			sectionId: section,
			prompt: 'hablar',
		})
		const ids = {
			languages,
			spanish,
			french,
			section,
			hola,
			adios,
			hablar,
		}

		vi.setSystemTime(LATER)

		/** `[card count, whether the date changed]` for each collection, by title. */
		const summary = async () => {
			const collections = await user.query(api.collections.list, {})
			return Object.fromEntries(
				collections.map(({ title, totalCardCount, modifiedAt }) => [
					title,
					[totalCardCount, modifiedAt === LATER],
				]),
			)
		}
		return { t, user, ids, summary }
	}

	it('counts the cards in subcollections', async () => {
		const { summary } = await setUp()

		expect(await summary()).toEqual({
			Languages: [3, false],
			Spanish: [3, false],
			French: [0, false],
		})
	})

	it('updates only the collection a card is created in or deleted from', async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.cards.create, { collectionId: ids.french })
		expect(await summary()).toEqual({
			Languages: [4, false],
			Spanish: [3, false],
			French: [1, true],
		})

		await user.mutation(api.cards.remove, {
			cardIds: [ids.hola, ids.hablar],
		})
		expect(await summary()).toEqual({
			Languages: [2, false],
			Spanish: [1, true],
			French: [1, true],
		})
	})

	it('updates both collections when a card moves, and again when that is undone', async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.cards.update, {
			cardId: ids.hola,
			collectionId: ids.french,
		})
		expect(await summary()).toEqual({
			Languages: [3, false],
			Spanish: [2, true],
			French: [1, true],
		})

		await user.mutation(api.collectionItems.moveToPlacements, {
			sections: [],
			cards: [
				{
					cardId: ids.hola,
					collectionId: ids.spanish,
					sectionId: null,
					rank: null,
				},
			],
		})
		expect(await summary()).toMatchObject({
			Spanish: [3, true],
			French: [0, true],
		})
	})

	it("moves a section's cards from one count to the other", async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.collectionItems.moveToCollection, {
			sectionIds: [ids.section],
			cardIds: [ids.hola],
			collectionId: ids.french,
		})

		expect(await summary()).toEqual({
			Languages: [3, false],
			Spanish: [1, true],
			French: [2, true],
		})
	})

	it("drops a deleted section's cards", async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.collectionItems.remove, {
			sectionIds: [ids.section],
			cardIds: [ids.hola, ids.hablar],
		})

		expect(await summary()).toEqual({
			Languages: [1, false],
			Spanish: [1, true],
			French: [0, false],
		})
	})

	it('keeps the total when a section becomes a subcollection', async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.sections.convertToCollection, {
			sectionIds: [ids.section],
		})

		expect(await summary()).toEqual({
			Languages: [3, false],
			Spanish: [3, true],
			French: [0, false],
			Verbs: [1, true],
		})
	})

	it('updates the old and new parents when a collection moves', async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.collections.update, {
			collectionId: ids.spanish,
			parentId: ids.french,
		})
		expect(await summary()).toEqual({
			Languages: [3, true],
			Spanish: [3, false],
			French: [3, true],
		})
	})

	it('updates the parent when a collection is deleted', async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.collections.remove, {
			collectionId: ids.spanish,
		})

		expect(await summary()).toEqual({
			Languages: [0, true],
			French: [0, false],
		})
	})

	it('changes the parent date, not its own, when a collection is renamed', async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.collections.update, {
			collectionId: ids.spanish,
			title: 'Español',
		})

		expect(await summary()).toEqual({
			Languages: [3, true],
			Español: [3, false],
			French: [0, false],
		})
	})

	it('changes the date when a section is created or renamed', async () => {
		const { user, ids, summary } = await setUp()

		await user.mutation(api.sections.create, {
			collectionId: ids.french,
			afterId: null,
		})
		await user.mutation(api.sections.update, {
			sectionId: ids.section,
			title: 'Verbos',
		})

		expect(await summary()).toEqual({
			Languages: [3, false],
			Spanish: [3, true],
			French: [0, true],
		})
	})

	it('leaves dates alone for edits, flags, reordering and descriptions', async () => {
		const { user, ids, summary } = await setUp()
		const before = await summary()

		await user.mutation(api.cards.update, {
			cardId: ids.hola,
			prompt: 'buenas',
			flaggedAt: 1,
			retiredAt: 1,
		})
		await user.mutation(api.cards.move, {
			cardIds: [ids.hola],
			sectionId: ids.section,
			afterId: null,
		})
		await user.mutation(api.collections.update, {
			collectionId: ids.spanish,
			title: 'Spanish',
			description: 'Everyday words',
		})

		expect(await summary()).toEqual(before)
	})

	it('backfills collections created before counting existed', async () => {
		const { t, user, ids, summary } = await setUp()
		await t.run(async ctx => {
			for (const id of [ids.languages, ids.spanish, ids.french]) {
				await ctx.db.patch('collections', id, {
					cardCount: undefined,
					modifiedAt: undefined,
				})
			}
		})
		// A card added before the backfill runs isn't counted twice.
		const added: Id<'cards'> = await user.mutation(api.cards.create, {
			collectionId: ids.spanish,
		})

		await t.mutation(internal.migrations.backfillCollectionContents, {})
		await t.finishAllScheduledFunctions(vi.runAllTimers)

		await expect(summary()).resolves.toMatchObject({
			Languages: [4, false],
			Spanish: [4, true],
			French: [0, false],
		})
		await user.mutation(api.cards.remove, { cardIds: [added] })
		await expect(summary()).resolves.toMatchObject({ Spanish: [3, true] })
	})
})
