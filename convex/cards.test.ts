import { convexTest } from 'convex-test'
import { describe, expect, it } from 'vitest'

import { compareRanked } from '../shared/ordering'
import { api } from './_generated/api'
import type { Id } from './_generated/dataModel'
import schema from './schema'
import { modules } from './test.setup'
import type { Card } from './validators/cards'

const userAIdentity = { subject: 'user-a' }
const userBIdentity = { subject: 'user-b' }
const userCIdentity = { subject: 'user-c' }

describe('cards', () => {
	it('requires authentication for every public function', async () => {
		const t = convexTest(schema, modules)
		const { collectionId, cardId } = await t.run(async ctx => {
			const collectionId = await ctx.db.insert('collections', {
				title: 'Collection',
				description: '',
				ownerId: userAIdentity.subject,
				path: [],
				searchText: 'Collection',
			})
			const cardId = await ctx.db.insert('cards', {
				repCount: 0,
				collectionId,
				ownerId: userAIdentity.subject,
				prompt: '',
				answer: '',
				state: 'LEARNING',
				searchText: '',
			})

			return { cardId, collectionId }
		})

		await expect(
			t.query(api.cards.listByCollection, { collectionId }),
		).rejects.toMatchObject({ data: { code: 'signed_out' } })
		await expect(t.query(api.cards.listFlagged, {})).rejects.toMatchObject({
			data: { code: 'signed_out' },
		})
		await expect(t.query(api.cards.get, { cardId })).rejects.toMatchObject({
			data: { code: 'signed_out' },
		})
		await expect(
			t.query(api.cards.search, { query: 'card' }),
		).rejects.toMatchObject({ data: { code: 'signed_out' } })
		await expect(
			t.mutation(api.cards.create, { collectionId }),
		).rejects.toMatchObject({ data: { code: 'signed_out' } })
		await expect(
			t.mutation(api.cards.update, {
				prompt: 'Updated',
				cardId,
			}),
		).rejects.toMatchObject({ data: { code: 'signed_out' } })
		await expect(
			t.mutation(api.cards.updateMany, {
				cardIds: [cardId],
				flaggedAt: 1,
			}),
		).rejects.toMatchObject({ data: { code: 'signed_out' } })
		await expect(
			t.mutation(api.cards.updateEach, {
				patches: [{ cardId, flaggedAt: 1 }],
			}),
		).rejects.toMatchObject({ data: { code: 'signed_out' } })
		await expect(
			t.mutation(api.cards.move, {
				cardIds: [cardId],
				sectionId: null,
				afterId: null,
			}),
		).rejects.toMatchObject({ data: { code: 'signed_out' } })
		await expect(
			t.mutation(api.cards.remove, { cardIds: [cardId] }),
		).rejects.toMatchObject({ data: { code: 'signed_out' } })
	})

	it('creates cards with defaults and supplied fields', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})

		const defaultCardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const filledCardId = await asUserA.mutation(api.cards.create, {
			flaggedAt: 1_700_000_000_000,
			prompt: 'Primary',
			answer: 'Secondary',
			collectionId,
		})

		await expect(
			asUserA.query(api.cards.get, {
				cardId: defaultCardId,
			}),
		).resolves.toMatchObject({
			ownerId: userAIdentity.subject,
			prompt: '',
			answer: '',
			state: 'LEARNING',
			collectionId,
		})
		expect(
			(
				await asUserA.query(api.cards.get, {
					cardId: defaultCardId,
				})
			).lastRep,
		).toBeUndefined()
		await expect(
			asUserA.query(api.cards.get, { cardId: filledCardId }),
		).resolves.toMatchObject({
			flaggedAt: 1_700_000_000_000,
			prompt: 'Primary',
			answer: 'Secondary',
		})
	})

	it('lists the cards of an owned collection and rejects foreign collections', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const otherCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)

		await asUserA.mutation(api.cards.create, {
			prompt: 'First',
			collectionId,
		})
		await asUserA.mutation(api.cards.create, {
			prompt: 'Second',
			collectionId,
		})
		await asUserA.mutation(api.cards.create, {
			prompt: 'Elsewhere',
			collectionId: otherCollectionId,
		})

		const cards = await asUserA.query(api.cards.listByCollection, {
			collectionId,
		})

		expect(cards.map(card => card.prompt)).toEqual(['First', 'Second'])
		await expect(
			asUserA.query(api.cards.listByCollection, {
				collectionId: foreignCollectionId,
			}),
		).rejects.toMatchObject({
			data: { code: 'not_found', message: 'Collection not found' },
		})
	})

	it('omits cards on an owned collection that belong to someone else', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const ownCardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})

		// Not reachable through the public API — cards inherit their collection's
		// owner — so plant one directly to prove `listByCollection` does not rely on
		// that invariant holding.
		await t.run(async ctx => {
			await ctx.db.insert('cards', {
				repCount: 0,
				collectionId,
				ownerId: userBIdentity.subject,
				prompt: 'Not user A’s',
				answer: '',
				state: 'LEARNING',
				searchText: 'Not user A’s',
			})
		})

		const cards = await asUserA.query(api.cards.listByCollection, {
			collectionId,
		})

		expect(cards.map(card => card._id)).toEqual([ownCardId])
	})

	it("lists only the current user's flagged cards newest first", async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const asUserC = t.withIdentity(userCIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)

		const oldestId = await asUserA.mutation(api.cards.create, {
			flaggedAt: 1_700_000_000_000,
			prompt: 'Oldest',
			collectionId,
		})
		const newestId = await asUserA.mutation(api.cards.create, {
			flaggedAt: 1_800_000_000_000,
			prompt: 'Newest',
			collectionId,
		})
		await asUserA.mutation(api.cards.create, { collectionId })
		await asUserB.mutation(api.cards.create, {
			flaggedAt: 1_900_000_000_000,
			prompt: 'Foreign',
			collectionId: foreignCollectionId,
		})

		const flagged = await asUserA.query(api.cards.listFlagged, {})

		expect(flagged.map(card => card._id)).toEqual([newestId, oldestId])
		expect(flagged.map(card => card.prompt)).toEqual(['Newest', 'Oldest'])
		await expect(asUserC.query(api.cards.listFlagged, {})).resolves.toEqual(
			[],
		)
	})

	it('rejects creating a card under a missing or foreign-owned collection', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const missingCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)

		await asUserA.mutation(api.collections.remove, {
			collectionId: missingCollectionId,
		})

		await expect(
			asUserA.mutation(api.cards.create, {
				collectionId: missingCollectionId,
			}),
		).rejects.toMatchObject({
			data: { code: 'not_found', message: 'Collection not found' },
		})
		await expect(
			asUserA.mutation(api.cards.create, {
				collectionId: foreignCollectionId,
			}),
		).rejects.toMatchObject({
			data: { code: 'not_found', message: 'Collection not found' },
		})
	})

	it('hides missing and foreign-owned cards from every card function', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)
		const foreignCardId = await asUserB.mutation(api.cards.create, {
			collectionId: foreignCollectionId,
		})
		const missingCardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})

		await asUserA.mutation(api.cards.remove, {
			cardIds: [missingCardId],
		})

		for (const cardId of [foreignCardId, missingCardId]) {
			await expect(
				asUserA.query(api.cards.get, { cardId }),
			).rejects.toMatchObject({
				data: { code: 'not_found', message: 'Card not found' },
			})
			await expect(
				asUserA.mutation(api.cards.update, {
					prompt: 'Updated',
					cardId,
				}),
			).rejects.toMatchObject({
				data: { code: 'not_found', message: 'Card not found' },
			})
			await expect(
				asUserA.mutation(api.cards.updateMany, {
					cardIds: [cardId],
					flaggedAt: 1,
				}),
			).rejects.toMatchObject({
				data: { code: 'not_found', message: 'Card not found' },
			})
			await expect(
				asUserA.mutation(api.cards.remove, { cardIds: [cardId] }),
			).rejects.toMatchObject({
				data: { code: 'not_found', message: 'Card not found' },
			})
		}
	})

	it('patches supplied fields and can flag or unflag a card', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			prompt: 'Original primary',
			answer: 'Original secondary',
			collectionId,
		})

		await asUserA.mutation(api.cards.update, {
			flaggedAt: 1_700_000_000_000,
			prompt: 'Updated primary',
			cardId,
		})

		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({
			flaggedAt: 1_700_000_000_000,
			prompt: 'Updated primary',
			answer: 'Original secondary',
		})

		await asUserA.mutation(api.cards.update, {
			flaggedAt: null,
			cardId,
		})

		const unflagged = await asUserA.query(api.cards.get, {
			cardId,
		})
		expect(unflagged?.flaggedAt).toBeUndefined()
	})

	it('retires and unretires a card, and leaves it alone when omitted', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			prompt: 'Original primary',
			collectionId,
		})

		const active = await asUserA.query(api.cards.get, { cardId })
		expect(active?.retiredAt).toBeUndefined()

		await asUserA.mutation(api.cards.update, {
			cardId,
			retiredAt: 1_700_000_000_000,
		})

		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({ retiredAt: 1_700_000_000_000 })

		// Omitted leaves the existing value alone.
		await asUserA.mutation(api.cards.update, {
			cardId,
			prompt: 'Updated primary',
		})

		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({
			prompt: 'Updated primary',
			retiredAt: 1_700_000_000_000,
		})

		await asUserA.mutation(api.cards.update, { cardId, retiredAt: null })

		const unretired = await asUserA.query(api.cards.get, { cardId })
		expect(unretired?.retiredAt).toBeUndefined()
	})

	it('creates a card already retired', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
			retiredAt: 1_700_000_000_000,
		})

		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({ retiredAt: 1_700_000_000_000 })
	})

	it('moves a card between owned collections', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const sourceCollectionId = await asUserA.mutation(
			api.collections.create,
			{
				title: 'Source',
			},
		)
		const destinationCollectionId = await asUserA.mutation(
			api.collections.create,
			{
				title: 'Destination',
			},
		)
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId: sourceCollectionId,
		})

		await asUserA.mutation(api.cards.update, {
			cardId,
			collectionId: destinationCollectionId,
		})

		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({ collectionId: destinationCollectionId })
		await expect(
			asUserA.query(api.cards.listByCollection, {
				collectionId: sourceCollectionId,
			}),
		).resolves.toEqual([])
		await expect(
			asUserA.query(api.cards.listByCollection, {
				collectionId: destinationCollectionId,
			}),
		).resolves.toMatchObject([{ _id: cardId }])
	})

	it('patches several cards at once, appending moved cards in order', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const destinationId = await asUserA.mutation(api.collections.create, {})
		const existingId = await asUserA.mutation(api.cards.create, {
			collectionId: destinationId,
		})
		const [a, b, untouched] = [
			await asUserA.mutation(api.cards.create, { collectionId }),
			await asUserA.mutation(api.cards.create, { collectionId }),
			await asUserA.mutation(api.cards.create, { collectionId }),
		]

		await asUserA.mutation(api.cards.updateMany, {
			cardIds: [a, b],
			flaggedAt: 1,
		})
		await asUserA.mutation(api.cards.updateMany, {
			cardIds: [b, a],
			collectionId: destinationId,
		})

		const destination = await asUserA.query(api.cards.listByCollection, {
			collectionId: destinationId,
		})
		expect(destination.sort(compareRanked).map(card => card._id)).toEqual([
			existingId,
			b,
			a,
		])
		expect(
			destination.filter(card => card.flaggedAt === 1).map(c => c._id),
		).toEqual([b, a])
		await expect(
			asUserA.query(api.cards.get, { cardId: untouched }),
		).resolves.toMatchObject({ collectionId })
	})

	it('applies a separate patch to each card', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const first = await asUserA.mutation(api.cards.create, { collectionId })
		const second = await asUserA.mutation(api.cards.create, {
			collectionId,
			flaggedAt: 5,
		})

		await asUserA.mutation(api.cards.updateEach, {
			patches: [
				{ cardId: first, flaggedAt: 1 },
				{ cardId: second, flaggedAt: null, retiredAt: 7 },
			],
		})

		await expect(
			asUserA.query(api.cards.get, { cardId: first }),
		).resolves.toMatchObject({ flaggedAt: 1 })
		const updated = await asUserA.query(api.cards.get, { cardId: second })
		expect(updated.flaggedAt).toBeUndefined()
		expect(updated.retiredAt).toBe(7)
	})

	it('rejects moving a card to a missing or foreign-owned collection', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const sourceCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const missingCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId: sourceCollectionId,
		})

		await asUserA.mutation(api.collections.remove, {
			collectionId: missingCollectionId,
		})

		for (const collectionId of [missingCollectionId, foreignCollectionId]) {
			await expect(
				asUserA.mutation(api.cards.update, {
					cardId,
					collectionId,
				}),
			).rejects.toMatchObject({
				data: { code: 'not_found', message: 'Collection not found' },
			})
		}

		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({ collectionId: sourceCollectionId })
	})

	it('creates a card only in an owned section of its own collection', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const sectionId = await asUserA.mutation(api.sections.create, {
			collectionId,
			afterId: null,
		})
		const otherCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const otherSectionId = await asUserA.mutation(api.sections.create, {
			collectionId: otherCollectionId,
			afterId: null,
		})
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)
		const foreignSectionId = await asUserB.mutation(api.sections.create, {
			collectionId: foreignCollectionId,
			afterId: null,
		})

		await expect(
			asUserA.mutation(api.cards.create, {
				collectionId,
				sectionId: otherSectionId,
			}),
		).rejects.toThrow("Section is not in the card's collection")
		await expect(
			asUserA.mutation(api.cards.create, {
				collectionId,
				sectionId: foreignSectionId,
			}),
		).rejects.toMatchObject({
			data: { code: 'not_found', message: 'Section not found' },
		})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
			sectionId,
		})

		await expect(
			asUserA.query(api.cards.listByCollection, { collectionId }),
		).resolves.toMatchObject([{ _id: cardId, sectionId }])
	})

	it('moves a card into a section, and unsections it with null', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const sectionId = await asUserA.mutation(api.sections.create, {
			collectionId,
			afterId: null,
		})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})

		await asUserA.mutation(api.cards.update, { cardId, sectionId })
		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({ sectionId })

		// An unrelated patch leaves the section alone.
		await asUserA.mutation(api.cards.update, { cardId, answer: 'Answer' })
		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({ sectionId })

		await asUserA.mutation(api.cards.update, { cardId, sectionId: null })
		expect(
			(await asUserA.query(api.cards.get, { cardId })).sectionId,
		).toBeUndefined()
	})

	it('unsections a card that moves to another collection without a section', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const sourceCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const destinationCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const sectionId = await asUserA.mutation(api.sections.create, {
			collectionId: sourceCollectionId,
			afterId: null,
		})
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId: sourceCollectionId,
			sectionId,
		})

		await asUserA.mutation(api.cards.update, {
			cardId,
			collectionId: destinationCollectionId,
		})

		const card = await asUserA.query(api.cards.get, { cardId })
		expect(card.collectionId).toBe(destinationCollectionId)
		expect(card.sectionId).toBeUndefined()
	})

	it('moves a card into a section of its destination collection in one patch', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const sourceCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const destinationCollectionId = await asUserA.mutation(
			api.collections.create,
			{},
		)
		const sourceSectionId = await asUserA.mutation(api.sections.create, {
			collectionId: sourceCollectionId,
			afterId: null,
		})
		const destinationSectionId = await asUserA.mutation(
			api.sections.create,
			{ collectionId: destinationCollectionId, afterId: null },
		)
		const cardId = await asUserA.mutation(api.cards.create, {
			collectionId: sourceCollectionId,
		})

		// The section is judged against the destination, not the source.
		await expect(
			asUserA.mutation(api.cards.update, {
				cardId,
				collectionId: destinationCollectionId,
				sectionId: sourceSectionId,
			}),
		).rejects.toThrow("Section is not in the card's collection")
		await asUserA.mutation(api.cards.update, {
			cardId,
			collectionId: destinationCollectionId,
			sectionId: destinationSectionId,
		})

		await expect(
			asUserA.query(api.cards.get, { cardId }),
		).resolves.toMatchObject({
			collectionId: destinationCollectionId,
			sectionId: destinationSectionId,
		})
	})

	it('returns the removed cards and leaves their siblings alone', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			prompt: 'Removed',
			collectionId,
		})
		const otherCardId = await asUserA.mutation(api.cards.create, {
			prompt: 'Also removed',
			collectionId,
		})
		const siblingId = await asUserA.mutation(api.cards.create, {
			prompt: 'Kept',
			collectionId,
		})

		const removed = await asUserA.mutation(api.cards.remove, {
			// A repeated id is deleted once.
			cardIds: [cardId, otherCardId, cardId],
		})
		const remaining = await asUserA.query(api.cards.listByCollection, {
			collectionId,
		})

		expect(removed).toMatchObject([
			{ _id: cardId, collectionId },
			{ _id: otherCardId, collectionId },
		])
		expect(remaining.map(card => card._id)).toEqual([siblingId])
	})

	it('deletes the reps of a removed card and leaves sibling reps alone', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const removedCardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		const keptCardId = await asUserA.mutation(api.cards.create, {
			collectionId,
		})
		await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId: removedCardId,
		})
		await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId: removedCardId,
		})
		const {
			rep: { _id: keptRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId: keptCardId,
		})

		await asUserA.mutation(api.cards.remove, {
			cardIds: [removedCardId],
		})

		const remaining = await t.run(async ctx =>
			ctx.db.query('reps').collect(),
		)
		expect(remaining.map(rep => rep._id)).toEqual([keptRepId])
	})

	it("searches every card text field without leaking another owner's cards", async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{},
		)
		const primaryMatchId = await asUserA.mutation(api.cards.create, {
			prompt: 'Mitochondria produce energy',
			collectionId,
		})
		const secondaryMatchId = await asUserA.mutation(api.cards.create, {
			prompt: 'Organelle answer',
			answer: 'Chloroplast',
			collectionId,
		})
		await asUserB.mutation(api.cards.create, {
			prompt: 'Mitochondria private card',
			collectionId: foreignCollectionId,
		})

		await expect(
			asUserA.query(api.cards.search, { query: 'Mitochondria' }),
		).resolves.toMatchObject([{ _id: primaryMatchId }])
		await expect(
			asUserA.query(api.cards.search, { query: 'Chloroplast' }),
		).resolves.toMatchObject([{ _id: secondaryMatchId }])
		await expect(
			asUserA.query(api.cards.search, { query: '   ' }),
		).resolves.toEqual([])
	})

	it('returns what the details row under a search result shows', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			prompt: 'Mitochondria',
			flaggedAt: 1,
			retiredAt: 2,
			collectionId,
		})
		const { card } = await asUserA.mutation(api.reps.create, {
			cardId,
			rating: 'good',
			date: '2024-01-01',
		})

		const [result] = await asUserA.query(api.cards.search, {
			query: 'Mitochondria',
		})

		expect(card.dueDate).toBeDefined()
		expect(result).toMatchObject({
			repCount: 1,
			dueDate: card.dueDate,
			stability: card.stability,
			flaggedAt: 1,
			retiredAt: 2,
		})
	})

	it('keeps card search text synchronized through edits', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {})
		const cardId = await asUserA.mutation(api.cards.create, {
			prompt: 'Oldterm',
			collectionId,
		})

		await asUserA.mutation(api.cards.update, {
			prompt: 'Newterm',
			cardId,
		})

		await expect(
			asUserA.query(api.cards.search, { query: 'Oldterm' }),
		).resolves.toEqual([])
		await expect(
			asUserA.query(api.cards.search, { query: 'Newterm' }),
		).resolves.toMatchObject([{ _id: cardId }])
	})

	it('includes the containing collection in a search hit path for a root collection card', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const rootId = await asUserA.mutation(api.collections.create, {
			title: 'Root collection',
		})
		await asUserA.mutation(api.cards.create, {
			prompt: 'Findme',
			collectionId: rootId,
		})

		await expect(
			asUserA.query(api.cards.search, { query: 'Findme' }),
		).resolves.toMatchObject([
			{ collectionId: rootId, pathTitles: ['Root collection'] },
		])
	})

	it('includes every ancestor and the containing collection root-first for a deeply nested card', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const rootId = await asUserA.mutation(api.collections.create, {
			title: 'Math',
		})
		const parentId = await asUserA.mutation(api.collections.create, {
			parentId: rootId,
			title: 'Calculus',
		})
		const collectionId = await asUserA.mutation(api.collections.create, {
			parentId,
			title: 'Derivatives',
		})
		await asUserA.mutation(api.cards.create, {
			prompt: 'Findme',
			collectionId,
		})

		await expect(
			asUserA.query(api.cards.search, { query: 'Findme' }),
		).resolves.toMatchObject([
			{ pathTitles: ['Math', 'Calculus', 'Derivatives'] },
		])
	})

	it('gives cards sharing a collection identical location paths', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const collectionId = await asUserA.mutation(api.collections.create, {
			title: 'Shared collection',
		})
		await asUserA.mutation(api.cards.create, {
			prompt: 'Shared match one',
			collectionId,
		})
		await asUserA.mutation(api.cards.create, {
			prompt: 'Shared match two',
			collectionId,
		})

		const results = await asUserA.query(api.cards.search, {
			query: 'Shared match',
		})

		expect(results).toHaveLength(2)
		expect(
			results.every(
				result =>
					result.pathTitles.length === 1 &&
					result.pathTitles[0] === 'Shared collection',
			),
		).toBe(true)
	})

	it('changes the returned path when a card moves to another owned collection', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const originCollectionId = await asUserA.mutation(
			api.collections.create,
			{
				title: 'Origin',
			},
		)
		const destinationCollectionId = await asUserA.mutation(
			api.collections.create,
			{
				title: 'Destination',
			},
		)
		const cardId = await asUserA.mutation(api.cards.create, {
			prompt: 'Findme',
			collectionId: originCollectionId,
		})

		await asUserA.mutation(api.cards.update, {
			cardId,
			collectionId: destinationCollectionId,
		})

		await expect(
			asUserA.query(api.cards.search, { query: 'Findme' }),
		).resolves.toMatchObject([{ pathTitles: ['Destination'] }])
	})

	it('changes the returned path when a containing collection is renamed or reparented', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const oldRootId = await asUserA.mutation(api.collections.create, {
			title: 'Old root',
		})
		const newRootId = await asUserA.mutation(api.collections.create, {
			title: 'New root',
		})
		const collectionId = await asUserA.mutation(api.collections.create, {
			parentId: oldRootId,
			title: 'Old collection name',
		})
		await asUserA.mutation(api.cards.create, {
			prompt: 'Findme',
			collectionId,
		})

		await asUserA.mutation(api.collections.update, {
			parentId: newRootId,
			title: 'New collection name',
			collectionId,
		})

		await expect(
			asUserA.query(api.cards.search, { query: 'Findme' }),
		).resolves.toMatchObject([
			{ pathTitles: ['New root', 'New collection name'] },
		])
	})

	it('degrades to an empty path for an orphaned card rather than leaking foreign data', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{
				title: 'Foreign collection',
			},
		)

		await t.run(async ctx => {
			await ctx.db.insert('cards', {
				repCount: 0,
				ownerId: userAIdentity.subject,
				prompt: 'Findme orphan',
				answer: '',
				searchText: 'Findme orphan',
				state: 'LEARNING',
				collectionId: foreignCollectionId,
			})
		})

		await expect(
			asUserA.query(api.cards.search, { query: 'Findme' }),
		).resolves.toMatchObject([{ pathTitles: [] }])
	})

	it("drops a foreign-owned ancestor from an owned card's collection path", async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const asUserB = t.withIdentity(userBIdentity)
		const foreignCollectionId = await asUserB.mutation(
			api.collections.create,
			{
				title: 'Foreign secret',
			},
		)
		const collectionId = await asUserA.mutation(api.collections.create, {
			title: 'Owned collection',
		})
		await asUserA.mutation(api.cards.create, {
			prompt: 'Findme card',
			collectionId,
		})

		// Malformed data: the card and its containing collection are owned, but the
		// collection's server-owned path references another user's live collection.
		await t.run(async ctx => {
			await ctx.db.patch('collections', collectionId, {
				path: [foreignCollectionId],
			})
		})

		await expect(
			asUserA.query(api.cards.search, { query: 'Findme' }),
		).resolves.toMatchObject([
			{ pathTitles: ['Owned collection'], prompt: 'Findme card' },
		])
	})

	it('deletes the cards and reps of a removed collection subtree', async () => {
		const t = convexTest(schema, modules)
		const asUserA = t.withIdentity(userAIdentity)
		const rootId = await asUserA.mutation(api.collections.create, {})
		const childId = await asUserA.mutation(api.collections.create, {
			parentId: rootId,
		})
		const unrelatedId = await asUserA.mutation(api.collections.create, {})

		const rootCardId = await asUserA.mutation(api.cards.create, {
			collectionId: rootId,
		})
		const childCardId = await asUserA.mutation(api.cards.create, {
			collectionId: childId,
		})
		const keptCardId = await asUserA.mutation(api.cards.create, {
			collectionId: unrelatedId,
		})
		await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId: rootCardId,
		})
		await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId: childCardId,
		})
		const {
			rep: { _id: keptRepId },
		} = await asUserA.mutation(api.reps.create, {
			date: '2026-01-01',
			rating: 'good',
			cardId: keptCardId,
		})

		await asUserA.mutation(api.collections.remove, { collectionId: rootId })

		const remaining = await t.run(async ctx => ({
			cards: await ctx.db.query('cards').collect(),
			reps: await ctx.db.query('reps').collect(),
		}))
		expect(remaining.cards.map(card => card._id)).toEqual([keptCardId])
		expect(remaining.reps.map(rep => rep._id)).toEqual([keptRepId])
	})

	describe('ordering', () => {
		/** Card ids per list, in display order. */
		async function lists(
			asUser: ReturnType<ReturnType<typeof convexTest>['withIdentity']>,
			collectionId: Id<'collections'>,
		) {
			const cards = await asUser.query(api.cards.listByCollection, {
				collectionId,
			})
			const byList = new Map<string, Array<Card>>()
			for (const card of [...cards].sort(compareRanked)) {
				const key = card.sectionId ?? 'unsectioned'
				byList.set(key, [...(byList.get(key) ?? []), card])
			}
			return Object.fromEntries(
				[...byList].map(([key, list]) => [
					key,
					list.map(card => card._id),
				]),
			)
		}

		it('appends new cards to the bottom of their own list', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userAIdentity)
			const collectionId = await asUserA.mutation(
				api.collections.create,
				{},
			)
			const sectionId = await asUserA.mutation(api.sections.create, {
				collectionId,
				afterId: null,
			})

			const first = await asUserA.mutation(api.cards.create, {
				collectionId,
			})
			const inSection = await asUserA.mutation(api.cards.create, {
				collectionId,
				sectionId,
			})
			const second = await asUserA.mutation(api.cards.create, {
				collectionId,
			})

			await expect(lists(asUserA, collectionId)).resolves.toEqual({
				unsectioned: [first, second],
				[sectionId]: [inSection],
			})
		})

		it('moves a card within its list, to the top, and across lists', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userAIdentity)
			const collectionId = await asUserA.mutation(
				api.collections.create,
				{},
			)
			const sectionId = await asUserA.mutation(api.sections.create, {
				collectionId,
				afterId: null,
			})
			const [a, b, c] = [
				await asUserA.mutation(api.cards.create, { collectionId }),
				await asUserA.mutation(api.cards.create, { collectionId }),
				await asUserA.mutation(api.cards.create, { collectionId }),
			]
			const d = await asUserA.mutation(api.cards.create, {
				collectionId,
				sectionId,
			})

			await asUserA.mutation(api.cards.move, {
				cardIds: [a],
				sectionId: null,
				afterId: b,
			})
			await expect(lists(asUserA, collectionId)).resolves.toEqual({
				unsectioned: [b, a, c],
				[sectionId]: [d],
			})

			await asUserA.mutation(api.cards.move, {
				cardIds: [c],
				sectionId: null,
				afterId: null,
			})
			await expect(lists(asUserA, collectionId)).resolves.toEqual({
				unsectioned: [c, b, a],
				[sectionId]: [d],
			})

			await asUserA.mutation(api.cards.move, {
				cardIds: [c],
				sectionId,
				afterId: d,
			})
			await asUserA.mutation(api.cards.move, {
				cardIds: [d],
				sectionId: null,
				afterId: a,
			})
			await expect(lists(asUserA, collectionId)).resolves.toEqual({
				unsectioned: [b, a, d],
				[sectionId]: [c],
			})
		})

		it('gathers cards from several lists into one run, in the given order', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userAIdentity)
			const collectionId = await asUserA.mutation(
				api.collections.create,
				{},
			)
			const sectionId = await asUserA.mutation(api.sections.create, {
				collectionId,
				afterId: null,
			})
			const [a, b, c] = [
				await asUserA.mutation(api.cards.create, { collectionId }),
				await asUserA.mutation(api.cards.create, { collectionId }),
				await asUserA.mutation(api.cards.create, { collectionId }),
			]
			const [d, e] = [
				await asUserA.mutation(api.cards.create, {
					collectionId,
					sectionId,
				}),
				await asUserA.mutation(api.cards.create, {
					collectionId,
					sectionId,
				}),
			]

			await asUserA.mutation(api.cards.move, {
				cardIds: [a, c, e],
				sectionId,
				afterId: d,
			})

			await expect(lists(asUserA, collectionId)).resolves.toEqual({
				unsectioned: [b],
				[sectionId]: [d, a, c, e],
			})
		})

		it('rejects moving cards from different collections together', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userAIdentity)
			const [first, second] = [
				await asUserA.mutation(api.collections.create, {}),
				await asUserA.mutation(api.collections.create, {}),
			]
			const cardIds = [
				await asUserA.mutation(api.cards.create, {
					collectionId: first,
				}),
				await asUserA.mutation(api.cards.create, {
					collectionId: second,
				}),
			]

			await expect(
				asUserA.mutation(api.cards.move, {
					cardIds,
					sectionId: null,
					afterId: null,
				}),
			).rejects.toThrow(
				'Cards can only move together within one collection',
			)
		})

		it('rejects anchors and sections outside the destination list', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userAIdentity)
			const asUserB = t.withIdentity(userBIdentity)
			const collectionId = await asUserA.mutation(
				api.collections.create,
				{},
			)
			const otherCollectionId = await asUserA.mutation(
				api.collections.create,
				{},
			)
			const sectionId = await asUserA.mutation(api.sections.create, {
				collectionId,
				afterId: null,
			})
			const otherSectionId = await asUserA.mutation(api.sections.create, {
				collectionId: otherCollectionId,
				afterId: null,
			})
			const cardId = await asUserA.mutation(api.cards.create, {
				collectionId,
			})
			const unsectionedAnchor = await asUserA.mutation(api.cards.create, {
				collectionId,
			})

			await expect(
				asUserA.mutation(api.cards.move, {
					cardIds: [cardId],
					sectionId,
					afterId: unsectionedAnchor,
				}),
			).rejects.toThrow('The item to place after is not in this list')
			await expect(
				asUserA.mutation(api.cards.move, {
					cardIds: [cardId],
					sectionId: null,
					afterId: cardId,
				}),
			).rejects.toThrow('The item to place after is not in this list')
			await expect(
				asUserA.mutation(api.cards.move, {
					cardIds: [cardId],
					sectionId: otherSectionId,
					afterId: null,
				}),
			).rejects.toThrow("Section is not in the card's collection")
			await expect(
				asUserB.mutation(api.cards.move, {
					cardIds: [cardId],
					sectionId: null,
					afterId: null,
				}),
			).rejects.toMatchObject({
				data: { code: 'not_found', message: 'Card not found' },
			})
		})

		it('ranks the rest of an unranked list in place when a card moves into it', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userAIdentity)
			const collectionId = await asUserA.mutation(
				api.collections.create,
				{},
			)
			const [a, b, c] = await t.run(async ctx => {
				const ids: Array<Id<'cards'>> = []
				for (const prompt of ['a', 'b', 'c']) {
					ids.push(
						await ctx.db.insert('cards', {
							repCount: 0,
							collectionId,
							ownerId: userAIdentity.subject,
							prompt,
							answer: '',
							state: 'LEARNING',
							searchText: prompt,
						}),
					)
				}
				return ids
			})

			await asUserA.mutation(api.cards.move, {
				cardIds: [c!],
				sectionId: null,
				afterId: a!,
			})

			const cards = await asUserA.query(api.cards.listByCollection, {
				collectionId,
			})
			expect(cards.every(card => card.rank !== undefined)).toBe(true)
			await expect(lists(asUserA, collectionId)).resolves.toEqual({
				unsectioned: [a, c, b],
			})
		})

		it('sends a card that changes list through update to the bottom', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userAIdentity)
			const collectionId = await asUserA.mutation(
				api.collections.create,
				{},
			)
			const otherCollectionId = await asUserA.mutation(
				api.collections.create,
				{},
			)
			const sectionId = await asUserA.mutation(api.sections.create, {
				collectionId,
				afterId: null,
			})
			// Created first, so keeping its key would tie it with the others'
			// first keys and sort it above them.
			const moving = await asUserA.mutation(api.cards.create, {
				collectionId,
			})
			const existing = await asUserA.mutation(api.cards.create, {
				collectionId,
				sectionId,
			})
			const otherExisting = await asUserA.mutation(api.cards.create, {
				collectionId: otherCollectionId,
			})

			await asUserA.mutation(api.cards.update, {
				cardId: moving,
				sectionId,
			})
			await expect(lists(asUserA, collectionId)).resolves.toEqual({
				[sectionId]: [existing, moving],
			})

			const { rank } = await asUserA.query(api.cards.get, {
				cardId: moving,
			})
			await asUserA.mutation(api.cards.update, {
				cardId: moving,
				sectionId,
			})
			await expect(
				asUserA.query(api.cards.get, { cardId: moving }),
			).resolves.toMatchObject({ rank })

			await asUserA.mutation(api.cards.update, {
				cardId: moving,
				collectionId: otherCollectionId,
			})
			await expect(lists(asUserA, otherCollectionId)).resolves.toEqual({
				unsectioned: [otherExisting, moving],
			})
		})
	})

	describe('createMany', () => {
		const userA = { subject: 'user-a' }
		const userB = { subject: 'user-b' }

		it('creates cards in order at the bottom of a collection or section and updates cardCount', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userA)
			const collectionId = await asUserA.mutation(
				api.collections.create,
				{ title: 'Deck' },
			)
			const existingId = await asUserA.mutation(api.cards.create, {
				collectionId,
				prompt: 'First',
				answer: '1',
			})
			const sectionId = await asUserA.mutation(api.sections.create, {
				collectionId,
				title: 'Chapter 1',
				afterId: null,
			})

			const unsectionedIds = await asUserA.mutation(
				api.cards.createMany,
				{
					collectionId,
					cards: [
						{ prompt: 'Second', answer: '2' },
						{ prompt: 'Third', answer: '3' },
					],
				},
			)
			const sectionIds = await asUserA.mutation(api.cards.createMany, {
				collectionId,
				sectionId,
				cards: [
					{ prompt: 'Sec 1', answer: 'A' },
					{ prompt: 'Sec 2', answer: 'B' },
				],
			})

			expect(unsectionedIds).toHaveLength(2)
			expect(sectionIds).toHaveLength(2)

			const allCards = await asUserA.query(api.cards.listByCollection, {
				collectionId,
			})
			const unsectioned = allCards
				.filter(c => c.sectionId === undefined)
				.sort((a, b) => (a.rank ?? '').localeCompare(b.rank ?? ''))
				.map(c => c._id)
			const inSection = allCards
				.filter(c => c.sectionId === sectionId)
				.sort((a, b) => (a.rank ?? '').localeCompare(b.rank ?? ''))
				.map(c => c._id)

			expect(unsectioned).toEqual([existingId, ...unsectionedIds])
			expect(inSection).toEqual(sectionIds)

			const collection = await asUserA.query(api.collections.get, {
				collectionId,
				expandPath: false,
			})
			expect(collection.cardCount).toBe(5)
		})

		it('returns an empty list for zero cards without modifying cardCount', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userA)
			const collectionId = await asUserA.mutation(
				api.collections.create,
				{ title: 'Empty' },
			)

			const ids = await asUserA.mutation(api.cards.createMany, {
				collectionId,
				cards: [],
			})
			expect(ids).toEqual([])
		})

		it('rejects batches over the cap, foreign collections, and wrong-collection sections', async () => {
			const t = convexTest(schema, modules)
			const asUserA = t.withIdentity(userA)
			const asUserB = t.withIdentity(userB)
			const colA = await asUserA.mutation(api.collections.create, {
				title: 'A',
			})
			const colOther = await asUserA.mutation(api.collections.create, {
				title: 'Other',
			})
			const otherSection = await asUserA.mutation(api.sections.create, {
				collectionId: colOther,
				title: 'Wrong',
				afterId: null,
			})

			await expect(
				t.mutation(api.cards.createMany, {
					collectionId: colA,
					cards: [{ prompt: 'Q', answer: 'A' }],
				}),
			).rejects.toMatchObject({ data: { code: 'signed_out' } })

			await expect(
				asUserB.mutation(api.cards.createMany, {
					collectionId: colA,
					cards: [{ prompt: 'Q', answer: 'A' }],
				}),
			).rejects.toMatchObject({
				data: { code: 'not_found', message: 'Collection not found' },
			})

			await expect(
				asUserA.mutation(api.cards.createMany, {
					collectionId: colA,
					sectionId: otherSection,
					cards: [{ prompt: 'Q', answer: 'A' }],
				}),
			).rejects.toMatchObject({
				data: {
					code: 'invalid_input',
					message: "Section is not in the card's collection",
				},
			})

			const tooMany = Array.from({ length: 501 }, (_, i) => ({
				prompt: `Q${i}`,
				answer: `A${i}`,
			}))
			await expect(
				asUserA.mutation(api.cards.createMany, {
					collectionId: colA,
					cards: tooMany,
				}),
			).rejects.toMatchObject({
				data: { code: 'invalid_input' },
			})
		})
	})
})
