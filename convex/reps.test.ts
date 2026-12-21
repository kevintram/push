import { convexTest } from 'convex-test'
import { DateTime } from 'luxon'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { api } from './_generated/api'
import schema from './schema'
import { modules } from './test.setup'

const userAIdentity = { subject: 'user-a' }
const userBIdentity = { subject: 'user-b' }

describe('reps', () => {
	afterEach(() => {
		vi.useRealTimers()
	})

	it('lists only the caller’s reps for an owned card, newest first', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const otherCardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})

		const { firstRepId, latestRepId } = await t.run(async ctx => {
			const firstRepId = await ctx.db.insert('reps', {
				cardId,
				date: '2026-01-01',
				ownerId: userAIdentity.subject,
				rating: 'hard',
				guess: 'First',
			})
			await ctx.db.insert('reps', {
				cardId,
				date: '2026-01-01',
				ownerId: userBIdentity.subject,
				rating: 'easy',
				guess: 'Foreign',
			})
			await ctx.db.insert('reps', {
				cardId: otherCardId,
				date: '2026-01-01',
				ownerId: userAIdentity.subject,
				rating: 'miss',
				guess: 'Other card',
			})
			const latestRepId = await ctx.db.insert('reps', {
				cardId,
				date: '2026-01-01',
				ownerId: userAIdentity.subject,
				rating: 'good',
				guess: 'Latest',
			})

			return { firstRepId, latestRepId }
		})

		const reps = await asUserA.query(api.reps.listByCard, {
			cardId,
		})

		expect(reps.map(rep => rep._id)).toEqual([latestRepId, firstRepId])
	})

	it('counts a card’s reps as they come and go', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const repCount = async () =>
			(await asUserA.query(api.cards.get, { cardId })).repCount
		expect(await repCount()).toBe(0)

		const { rep } = await asUserA.mutation(api.reps.create, {
			cardId,
			date: '2026-01-01',
			rating: 'good',
		})
		await asUserA.mutation(api.reps.create, {
			cardId,
			date: '2026-01-02',
			rating: 'good',
		})
		expect(await repCount()).toBe(2)

		await asUserA.mutation(api.reps.remove, { repId: rep._id })
		expect(await repCount()).toBe(1)
	})

	it('counts the reps of a card that predates the stored count', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		await t.run(async ctx => {
			await ctx.db.patch('cards', cardId, { repCount: undefined })
			await ctx.db.insert('reps', {
				cardId,
				date: '2026-01-01',
				ownerId: userAIdentity.subject,
				rating: 'good',
				guess: '',
			})
		})
		const repCount = async () =>
			(await asUserA.query(api.cards.get, { cardId })).repCount
		expect(await repCount()).toBe(1)

		await asUserA.mutation(api.reps.create, {
			cardId,
			date: '2026-01-02',
			rating: 'good',
		})
		expect(await repCount()).toBe(2)
	})

	it('reads a rep that has no guess yet as an empty guess', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const repId = await t.run(ctx =>
			ctx.db.insert('reps', {
				cardId,
				date: '2026-01-01',
				ownerId: userAIdentity.subject,
				rating: 'good',
				description: 'Old description',
				notes: 'Old notes',
			}),
		)

		const rep = await asUserA.query(api.reps.get, { repId })

		expect(rep.guess).toBe('')
		expect(rep).not.toHaveProperty('description')
		expect(rep).not.toHaveProperty('notes')
	})

	it('rejects listing reps for missing or foreign cards', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const missingCardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)
		const foreignCardId = await asUserB.mutation(api.cards.create, {
			collectionId: foreignCollectionId,
		})

		await asUserA.mutation(api.cards.remove, {
			cardIds: [missingCardId],
		})

		for (const cardId of [foreignCardId, missingCardId]) {
			await expect(
				asUserA.query(api.reps.listByCard, { cardId }),
			).rejects.toMatchObject({ data: 'Card not found' })
		}
	})

	it('gets an owned rep and rejects missing or foreign reps', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)
		const foreignCardId = await asUserB.mutation(api.cards.create, {
			collectionId: foreignCollectionId,
		})

		const { ownedReviewId, foreignRepId, missingRepId } = await t.run(
			async ctx => {
				const ownedReviewId = await ctx.db.insert('reps', {
					cardId,
					date: '2026-01-01',
					ownerId: userAIdentity.subject,
					rating: 'good',
					guess: 'Owned',
				})
				const foreignRepId = await ctx.db.insert('reps', {
					cardId: foreignCardId,
					date: '2026-01-01',
					ownerId: userBIdentity.subject,
					rating: 'easy',
					guess: 'Foreign',
				})
				const missingRepId = await ctx.db.insert('reps', {
					cardId,
					date: '2026-01-01',
					ownerId: userAIdentity.subject,
					rating: 'miss',
					guess: 'Missing',
				})
				await ctx.db.delete('reps', missingRepId)

				return { ownedReviewId, foreignRepId, missingRepId }
			},
		)

		await expect(
			asUserA.query(api.reps.get, { repId: ownedReviewId }),
		).resolves.toMatchObject({
			_id: ownedReviewId,
			guess: 'Owned',
		})

		for (const repId of [foreignRepId, missingRepId]) {
			await expect(
				asUserA.query(api.reps.get, { repId }),
			).rejects.toMatchObject({ data: 'Rep not found' })
		}
	})

	it('returns the new rep and its card after SRS runs', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})

		const { rep, card } = await asUserA.mutation(api.reps.create, {
			date: '2024-01-01',
			rating: 'good',
			cardId,
		})

		expect(rep.stabilityAfter).toBeDefined()
		expect(card.stability).toBe(rep.stabilityAfter)
		expect(card.dueDate).toBe(rep.dueDateAfter)
	})

	it('patches supplied fields and keeps the rest', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: repId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2024-01-01',
			guess: 'Original',
			rating: 'hard',
			cardId,
		})

		await asUserA.mutation(api.reps.update, {
			guess: 'Updated',
			rating: 'good',
			repId,
		})

		await expect(
			asUserA.query(api.reps.get, { repId }),
		).resolves.toMatchObject({
			date: '2024-01-01',
			guess: 'Updated',
			rating: 'good',
		})
	})

	it('preserves the completion day when omitted and applies it when passed', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: repId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-08-01',
			rating: 'good',
			cardId,
		})

		await asUserA.mutation(api.reps.update, {
			date: '2026-08-09',
			rating: 'hard',
			repId,
		})

		const completed = await asUserA.query(api.reps.get, { repId })
		expect(completed.date).toBe('2026-08-09')

		await asUserA.mutation(api.reps.update, {
			rating: 'easy',
			repId,
		})

		await expect(
			asUserA.query(api.reps.get, { repId }),
		).resolves.toMatchObject({
			date: completed.date,
			rating: 'easy',
		})

		await asUserA.mutation(api.reps.update, {
			date: '2026-08-08',
			rating: 'hard',
			repId,
		})

		await expect(
			asUserA.query(api.reps.get, { repId }),
		).resolves.toMatchObject({ date: '2026-08-08', rating: 'hard' })
	})

	it('rejects malformed dates without changing persisted or derived state', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})

		await expect(
			asUserA.mutation(api.reps.create, {
				date: '+012345-01-01',
				rating: 'good',
				cardId,
			}),
		).rejects.toThrow('Invalid date-only value')

		const {
			rep: { _id: repId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-08-01',
			rating: 'good',
			cardId,
		})
		const reviewBefore = await asUserA.query(api.reps.get, { repId })
		const cardBefore = await asUserA.query(api.cards.get, {
			cardId,
		})

		await expect(
			asUserA.mutation(api.reps.update, {
				date: '+012345-01-01',
				repId,
			}),
		).rejects.toThrow('Invalid date-only value')

		expect(await asUserA.query(api.reps.get, { repId })).toEqual(
			reviewBefore,
		)
		expect(await asUserA.query(api.cards.get, { cardId })).toEqual(
			cardBefore,
		)
	})

	it('bounds completion dates to the latest possible local today', async () => {
		vi.useFakeTimers()
		vi.setSystemTime(
			DateTime.fromISO('2026-08-09T23:59:59.999Z').toJSDate(),
		)

		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const tomorrow = DateTime.utc().plus({ days: 1 }).toISODate()!
		const dayAfterTomorrow = DateTime.utc().plus({ days: 2 }).toISODate()!

		const {
			rep: { _id: completedReviewId },
		} = await asUserA.mutation(api.reps.create, {
			date: tomorrow,
			rating: 'good',
			cardId,
		})
		const completedBefore = await asUserA.query(api.reps.get, {
			repId: completedReviewId,
		})
		const cardBefore = await asUserA.query(api.cards.get, {
			cardId,
		})
		await expect(
			asUserA.mutation(api.reps.update, {
				date: dayAfterTomorrow,
				repId: completedReviewId,
			}),
		).rejects.toMatchObject({
			data: "Can't have a completed rep in the future",
		})
		expect(
			await asUserA.query(api.reps.get, {
				repId: completedReviewId,
			}),
		).toEqual(completedBefore)
		expect(await asUserA.query(api.cards.get, { cardId })).toEqual(
			cardBefore,
		)
		await expect(
			asUserA.mutation(api.reps.create, {
				date: dayAfterTomorrow,
				rating: 'good',
				cardId,
			}),
		).rejects.toMatchObject({
			data: "Can't have a completed rep in the future",
		})
	})

	// The date rules postdate any rep already in the database, so applying
	// them to a stored date nobody is editing would strand such a row: its
	// autosaved guess would fail forever with no in-app way to repair it.
	it.each([
		['a far-future day', DateTime.utc().plus({ days: 30 }).toISODate()!],
		['a non-canonical day', '2026-8-9'],
	])('edits the guess on a completed rep stored with %s', async (_, date) => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const repId = await t.run(async ctx =>
			ctx.db.insert('reps', {
				date,
				guess: '',
				ownerId: 'user-a',
				rating: 'good' as const,
				cardId,
			}),
		)

		await asUserA.mutation(api.reps.update, {
			guess: 'still editable',
			repId,
		})

		await expect(
			asUserA.query(api.reps.get, { repId }),
		).resolves.toMatchObject({
			date,
			guess: 'still editable',
			rating: 'good',
		})
	})

	it('rejects updating a missing or foreign rep', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: repId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-08-01',
			rating: 'good',
			cardId,
		})
		const missingRepId = await t.run(async ctx => {
			const id = await ctx.db.insert('reps', {
				guess: '',
				rating: 'good',
				date: '2026-01-01',
				ownerId: userAIdentity.subject,
				cardId,
			})
			await ctx.db.delete('reps', id)
			return id
		})

		for (const targetId of [repId, missingRepId]) {
			await expect(
				(targetId === repId ? asUserB : asUserA).mutation(
					api.reps.update,
					{ guess: 'Hijacked', repId: targetId },
				),
			).rejects.toMatchObject({ data: 'Rep not found' })
		}
	})

	it('returns the removed rep and leaves its siblings alone', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: removedId },
		} = await asUserA.mutation(api.reps.create, {
			guess: 'Removed',
			date: '2026-08-01',
			rating: 'good',
			cardId,
		})
		const {
			rep: { _id: siblingId },
		} = await asUserA.mutation(api.reps.create, {
			guess: 'Kept',
			date: '2026-08-01',
			rating: 'good',
			cardId,
		})

		const removed = await asUserA.mutation(api.reps.remove, {
			repId: removedId,
		})
		const remaining = await asUserA.query(api.reps.listByCard, {
			cardId,
		})

		expect(removed).toMatchObject({ _id: removedId, cardId })
		expect(remaining.map(rep => rep._id)).toEqual([siblingId])
	})

	it('rejects removing a missing or foreign rep', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: repId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-08-01',
			rating: 'good',
			cardId,
		})
		const missingRepId = await t.run(async ctx => {
			const id = await ctx.db.insert('reps', {
				guess: '',
				rating: 'good',
				date: '2026-01-01',
				ownerId: userAIdentity.subject,
				cardId,
			})
			await ctx.db.delete('reps', id)
			return id
		})

		for (const targetId of [repId, missingRepId]) {
			await expect(
				(targetId === repId ? asUserB : asUserA).mutation(
					api.reps.remove,
					{ repId: targetId },
				),
			).rejects.toMatchObject({ data: 'Rep not found' })
		}
	})

	it('completing a rep advances the card and records SRS snapshots', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: repId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-10',
			rating: 'good',
			cardId,
		})

		const rep = await asUserA.query(api.reps.get, { repId })
		const card = await asUserA.query(api.cards.get, { cardId })

		expect(rep).toMatchObject({
			difficultyAfter: expect.any(Number),
			dueDateAfter: '2026-01-12',
			dueDateBefore: '2026-01-10',
			stateAfter: 'REVIEW',
			stateBefore: 'LEARNING',
			stabilityAfter: expect.any(Number),
		})
		expect(rep).not.toHaveProperty('stepAfter')
		expect(card).toMatchObject({
			difficulty: rep.difficultyAfter,
			dueDate: rep.dueDateAfter,
			lastRep: { id: repId, date: '2026-01-10', rating: 'good' },
			stability: rep.stabilityAfter,
			state: rep.stateAfter,
		})
		expect(card).not.toHaveProperty('step')
	})

	it('re-rating an older rep rewrites the downstream replay chain', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: firstRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId,
		})
		const {
			rep: { _id: secondRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-10',
			rating: 'good',
			cardId,
		})
		const secondBefore = await asUserA.query(api.reps.get, {
			repId: secondRepId,
		})

		await asUserA.mutation(api.reps.update, {
			rating: 'easy',
			repId: firstRepId,
		})

		const firstAfter = await asUserA.query(api.reps.get, {
			repId: firstRepId,
		})
		const secondAfter = await asUserA.query(api.reps.get, {
			repId: secondRepId,
		})
		const card = await asUserA.query(api.cards.get, { cardId })

		expect(secondAfter.stabilityBefore).toBe(firstAfter.stabilityAfter)
		expect(secondAfter.difficultyBefore).toBe(firstAfter.difficultyAfter)
		expect(secondAfter.stabilityAfter).not.toBe(secondBefore.stabilityAfter)
		expect(card?.stability).toBe(secondAfter.stabilityAfter)
		expect(card?.dueDate).toBe(secondAfter.dueDateAfter)
		expect(card?.lastRep).toEqual({
			id: secondRepId,
			date: '2026-01-10',
			rating: 'good',
		})
	})

	it('replays snapshots and card state when a completion moves across another', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: firstRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId,
		})
		const {
			rep: { _id: secondRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-10',
			rating: 'hard',
			cardId,
		})
		const secondBeforeMove = await asUserA.query(api.reps.get, {
			repId: secondRepId,
		})

		await asUserA.mutation(api.reps.update, {
			date: '2026-01-15',
			repId: firstRepId,
		})

		const secondAfterLaterMove = await asUserA.query(api.reps.get, {
			repId: secondRepId,
		})
		const firstAfterLaterMove = await asUserA.query(api.reps.get, {
			repId: firstRepId,
		})
		const cardAfterLaterMove = await asUserA.query(api.cards.get, {
			cardId,
		})

		expect(secondAfterLaterMove).toMatchObject({
			date: '2026-01-10',
			stateBefore: 'LEARNING',
			dueDateBefore: '2026-01-10',
		})
		expect(secondAfterLaterMove.stabilityBefore).not.toBe(
			secondBeforeMove.stabilityBefore,
		)
		expect(firstAfterLaterMove).toMatchObject({
			date: '2026-01-15',
			stabilityBefore: secondAfterLaterMove.stabilityAfter,
			difficultyBefore: secondAfterLaterMove.difficultyAfter,
			stateBefore: secondAfterLaterMove.stateAfter,
			dueDateBefore: secondAfterLaterMove.dueDateAfter,
		})
		expect(firstAfterLaterMove).not.toHaveProperty('stepBefore')
		expect(cardAfterLaterMove).toMatchObject({
			stability: firstAfterLaterMove.stabilityAfter,
			difficulty: firstAfterLaterMove.difficultyAfter,
			state: firstAfterLaterMove.stateAfter,
			dueDate: firstAfterLaterMove.dueDateAfter,
			lastRep: {
				id: firstRepId,
				date: '2026-01-15',
				rating: 'good',
			},
		})
		expect(cardAfterLaterMove).not.toHaveProperty('step')

		await asUserA.mutation(api.reps.update, {
			date: '2026-01-01',
			repId: firstRepId,
		})

		const firstAfterEarlierMove = await asUserA.query(api.reps.get, {
			repId: firstRepId,
		})
		const secondAfterEarlierMove = await asUserA.query(api.reps.get, {
			repId: secondRepId,
		})
		const cardAfterEarlierMove = await asUserA.query(api.cards.get, {
			cardId,
		})

		expect(secondAfterEarlierMove).toMatchObject({
			date: '2026-01-10',
			stabilityBefore: firstAfterEarlierMove.stabilityAfter,
			difficultyBefore: firstAfterEarlierMove.difficultyAfter,
			stateBefore: firstAfterEarlierMove.stateAfter,
			dueDateBefore: firstAfterEarlierMove.dueDateAfter,
		})
		expect(secondAfterEarlierMove).not.toHaveProperty('stepBefore')
		expect(cardAfterEarlierMove).toMatchObject({
			stability: secondAfterEarlierMove.stabilityAfter,
			difficulty: secondAfterEarlierMove.difficultyAfter,
			state: secondAfterEarlierMove.stateAfter,
			dueDate: secondAfterEarlierMove.dueDateAfter,
			lastRep: {
				id: secondRepId,
				date: '2026-01-10',
				rating: 'hard',
			},
		})
		expect(cardAfterEarlierMove).not.toHaveProperty('step')
	})

	it('deleting the only completed rep resets the card to fresh state', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: repId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId,
		})

		await asUserA.mutation(api.reps.remove, { repId })

		const card = await asUserA.query(api.cards.get, { cardId })
		expect(card?.state).toBe('LEARNING')
		expect(card?.stability).toBeUndefined()
		expect(card?.difficulty).toBeUndefined()
		expect(card?.step).toBe(0)
		expect(card?.dueDate).toBeUndefined()
		expect(card?.lastRep).toBeUndefined()
	})

	it('deleting the last completion falls back to the preceding completion', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const {
			rep: { _id: firstRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId,
		})
		const {
			rep: { _id: lastRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-10',
			rating: 'easy',
			cardId,
		})

		await asUserA.mutation(api.reps.remove, { repId: lastRepId })

		expect(
			(await asUserA.query(api.cards.get, { cardId })).lastRep,
		).toEqual({ id: firstRepId, date: '2026-01-01', rating: 'good' })
	})

	it('uses same-day creation order for the last completed rep', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'miss',
			cardId,
		})
		const {
			rep: { _id: lastRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId,
		})

		expect(
			(await asUserA.query(api.cards.get, { cardId })).lastRep,
		).toEqual({ id: lastRepId, date: '2026-01-01', rating: 'good' })
	})
})
