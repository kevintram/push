import { convexTest } from 'convex-test'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { compareRanked, type Ranked } from '../shared/ordering'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import schema from './schema'
import { modules } from './test.setup'

const ownerId = 'user-a'

describe('migrations.backfillRanks', () => {
	it('ranks unranked sections and cards without changing any list order', async () => {
		const t = convexTest(schema, modules)
		const ids = await t.run(async ctx => {
			const collectionId = await ctx.db.insert('collections', {
				title: 'Collection',
				description: '',
				ownerId,
				path: [],
				searchText: 'Collection',
			})
			const insertSection = (title: string) =>
				ctx.db.insert('sections', { collectionId, ownerId, title })
			const insertCard = (
				prompt: string,
				sectionId?: Id<'sections'>,
				rank?: string,
			) =>
				ctx.db.insert('cards', {
					collectionId,
					...(sectionId && { sectionId }),
					...(rank && { rank }),
					ownerId,
					prompt,
					answer: '',
					notes: '',
					state: 'LEARNING',
					searchText: prompt,
				})

			const first = await insertSection('First')
			const second = await insertSection('Second')
			return {
				collectionId,
				sections: [first, second],
				unsectioned: [await insertCard('u1'), await insertCard('u2')],
				// An already ranked card stays last; the unranked ones go above it.
				first: [
					await insertCard('f1', first),
					await insertCard('f2', first),
					await insertCard('f3', first, 'a0'),
				],
			}
		})

		await t.mutation(internal.migrations.backfillRanks, {})

		await t.run(async ctx => {
			const sections = await ctx.db.query('sections').collect()
			const cards = await ctx.db.query('cards').collect()
			expect([...sections, ...cards].every(row => row.rank)).toBe(true)

			const ordered = (rows: Array<Ranked>) =>
				[...rows].sort(compareRanked)
			expect(ordered(sections).map(row => row._id)).toEqual(ids.sections)
			expect(
				ordered(cards.filter(card => !card.sectionId)).map(
					card => card._id,
				),
			).toEqual(ids.unsectioned)
			expect(
				ordered(
					cards.filter(card => card.sectionId === ids.sections[0]),
				).map(card => card._id),
			).toEqual(ids.first)
		})
	})
})

describe('migrations.replayAllCardSrs', () => {
	afterEach(() => {
		vi.useRealTimers()
		vi.restoreAllMocks()
	})

	// Due dates are ts-fsrs at 90% retention; at 85% they would be
	// 2024-01-05 and 2024-01-25.
	it('reschedules every card under the current retention, across pages', async () => {
		vi.useFakeTimers()
		vi.spyOn(console, 'log').mockImplementation(() => {})
		const consoleError = vi
			.spyOn(console, 'error')
			.mockImplementation(() => {})
		const t = convexTest(schema, modules)
		const ids = await t.run(async ctx => {
			const collectionId = await ctx.db.insert('collections', {
				title: 'Collection',
				description: '',
				ownerId,
				path: [],
				searchText: 'Collection',
			})
			// Derived fields left over from an older retention target.
			const insertCard = (prompt: string) =>
				ctx.db.insert('cards', {
					collectionId,
					ownerId,
					prompt,
					answer: '',
					notes: '',
					state: 'REVIEW',
					step: undefined,
					dueDate: '2030-01-01',
					searchText: prompt,
				})
			const insertRep = (
				cardId: Id<'cards'>,
				date: string,
				rating: 'good' | 'hard',
			) =>
				ctx.db.insert('reps', {
					ownerId,
					cardId,
					rating,
					dueDateAfter: '2030-01-01',
					date,
					description: '',
					notes: '',
				})

			// More than one page of reviewed cards.
			const reviewed: Array<Id<'cards'>> = []
			for (let index = 0; index < 12; index++) {
				const cardId = await insertCard(`reviewed ${index}`)
				await insertRep(cardId, '2024-01-01', 'good')
				await insertRep(cardId, '2024-01-05', 'hard')
				reviewed.push(cardId)
			}
			const broken = await insertCard('broken')
			await insertRep(broken, 'not-a-date', 'good')
			return {
				reviewed,
				broken,
				unreviewed: await insertCard('unreviewed'),
			}
		})

		await t.mutation(internal.migrations.replayAllCardSrs, {})
		await t.finishAllScheduledFunctions(vi.runAllTimers)

		await t.run(async ctx => {
			for (const cardId of ids.reviewed) {
				const card = await ctx.db.get('cards', cardId)
				expect(card).toMatchObject({
					dueDate: '2024-01-16',
					state: 'REVIEW',
					lastRep: { date: '2024-01-05', rating: 'hard' },
				})
				const reps = await ctx.db
					.query('reps')
					.withIndex('by_cardId_date', q => q.eq('cardId', cardId))
					.collect()
				expect(reps.map(rep => rep.dueDateAfter)).toEqual([
					'2024-01-03',
					'2024-01-16',
				])
			}

			// A card that cannot replay is logged and left untouched.
			expect(await ctx.db.get('cards', ids.broken)).toMatchObject({
				dueDate: '2030-01-01',
			})
			expect(consoleError).toHaveBeenCalledWith(
				expect.stringContaining(ids.broken),
				expect.any(Error),
			)

			// A card without completed reviews is unscheduled.
			const unreviewed = await ctx.db.get('cards', ids.unreviewed)
			expect(unreviewed?.state).toBe('LEARNING')
			expect(unreviewed?.dueDate).toBeUndefined()
		})
	})
})

describe('migrations.dropCardNotes', () => {
	it('unsets card notes and recomputes searchText without them', async () => {
		const t = convexTest(schema, modules)
		const cardId = await t.run(async ctx => {
			const collectionId = await ctx.db.insert('collections', {
				title: 'Collection',
				description: '',
				ownerId,
				path: [],
				searchText: 'Collection',
			})
			return await ctx.db.insert('cards', {
				collectionId,
				ownerId,
				prompt: 'Prompt',
				answer: 'Answer',
				notes: 'Legacy note',
				state: 'LEARNING',
				searchText: 'Prompt\nAnswer\nLegacy note',
			})
		})

		await t.mutation(internal.migrations.dropCardNotes, {})

		await t.run(async ctx => {
			const card = await ctx.db.get('cards', cardId)
			expect(card?.notes).toBeUndefined()
			expect(card?.searchText).toBe('Prompt\nAnswer')
		})
	})
})

describe('migrations.migrateReviewsToReps', () => {
	it('moves legacy reviews to reps, updates card lastRep, and is idempotent', async () => {
		const t = convexTest(schema, modules)
		const { cardId } = await t.run(async ctx => {
			const collectionId = await ctx.db.insert('collections', {
				title: 'Collection',
				description: '',
				ownerId,
				path: [],
				searchText: 'Collection',
			})
			const cardId = await ctx.db.insert('cards', {
				collectionId,
				ownerId,
				prompt: 'Prompt',
				answer: 'Answer',
				state: 'REVIEW',
				dueDate: '2024-01-16',
				searchText: 'Prompt\nAnswer',
			})
			await ctx.db.insert('reviews', {
				ownerId,
				cardId,
				rating: 'good',
				date: '2024-01-01',
				description: 'First',
				notes: 'Note 1',
				dueDateAfter: '2024-01-03',
			})
			const secondReviewId = await ctx.db.insert('reviews', {
				ownerId,
				cardId,
				rating: 'hard',
				date: '2024-01-05',
				description: 'Second',
				notes: 'Note 2',
				dueDateAfter: '2024-01-16',
			})
			await ctx.db.patch('cards', cardId, {
				lastReview: {
					id: secondReviewId,
					date: '2024-01-05',
					rating: 'hard',
				},
			})
			return { cardId }
		})

		await t.mutation(internal.migrations.migrateReviewsToReps, {})
		// Running a second time is a no-op and does not duplicate reps.
		await t.mutation(internal.migrations.migrateReviewsToReps, {})

		await t.run(async ctx => {
			expect(await ctx.db.query('reviews').collect()).toEqual([])
			const reps = await ctx.db
				.query('reps')
				.withIndex('by_cardId_date', q => q.eq('cardId', cardId))
				.order('asc')
				.collect()
			expect(reps).toMatchObject([
				{
					date: '2024-01-01',
					rating: 'good',
					description: 'First',
					notes: 'Note 1',
				},
				{
					date: '2024-01-05',
					rating: 'hard',
					description: 'Second',
					notes: 'Note 2',
				},
			])
			const card = await ctx.db.get('cards', cardId)
			expect(card?.lastReview).toBeUndefined()
			expect(card?.lastRep).toEqual({
				id: reps[1]?._id,
				date: '2024-01-05',
				rating: 'hard',
			})
		})
	})

	it('replays SRS when a card already has new reps before legacy reviews migrate', async () => {
		const t = convexTest(schema, modules)
		const cardId = await t.run(async ctx => {
			const collectionId = await ctx.db.insert('collections', {
				title: 'Collection',
				description: '',
				ownerId,
				path: [],
				searchText: 'Collection',
			})
			const cardId = await ctx.db.insert('cards', {
				collectionId,
				ownerId,
				prompt: 'Prompt',
				answer: 'Answer',
				state: 'REVIEW',
				dueDate: '2024-01-07',
				searchText: 'Prompt\nAnswer',
			})
			await ctx.db.insert('reviews', {
				ownerId,
				cardId,
				rating: 'good',
				date: '2024-01-01',
				description: 'Legacy',
				notes: '',
			})
			const newRepId = await ctx.db.insert('reps', {
				ownerId,
				cardId,
				rating: 'hard',
				date: '2024-01-05',
				description: 'Post-deploy',
				notes: '',
			})
			await ctx.db.patch('cards', cardId, {
				lastRep: {
					id: newRepId,
					date: '2024-01-05',
					rating: 'hard',
				},
			})
			return cardId
		})

		await t.mutation(internal.migrations.migrateReviewsToReps, {})

		await t.run(async ctx => {
			expect(await ctx.db.query('reviews').collect()).toEqual([])
			const card = await ctx.db.get('cards', cardId)
			expect(card).toMatchObject({
				dueDate: '2024-01-16',
				state: 'REVIEW',
				lastRep: { date: '2024-01-05', rating: 'hard' },
			})
		})
	})
})
