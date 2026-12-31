import { convexTest, type TestConvex } from 'convex-test'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from './_generated/api'
import schema from './schema'
import { modules } from './test.setup'

const tables = ['collections', 'sections', 'cards', 'reps'] as const

/** Gives the user a collection with a section, a card and `repCount` reps. */
async function seed(
	t: TestConvex<typeof schema>,
	ownerId: string,
	repCount = 1,
) {
	await t.run(async ctx => {
		const collectionId = await ctx.db.insert('collections', {
			title: 'Collection',
			description: '',
			ownerId,
			path: [],
			searchText: 'Collection',
		})
		const sectionId = await ctx.db.insert('sections', {
			collectionId,
			ownerId,
			title: '',
		})
		const cardId = await ctx.db.insert('cards', {
			collectionId,
			sectionId,
			ownerId,
			prompt: '',
			answer: '',
			state: 'LEARNING',
			repCount,
			searchText: '',
		})
		for (let index = 0; index < repCount; index++) {
			await ctx.db.insert('reps', {
				ownerId,
				cardId,
				rating: 'good',
				date: '2026-01-01',
				guess: '',
			})
		}
	})
}

async function countRows(t: TestConvex<typeof schema>, ownerId: string) {
	return await t.run(async ctx => {
		const rows = await Promise.all(
			tables.map(table => ctx.db.query(table).collect()),
		)
		return rows.flat().filter(row => row.ownerId === ownerId).length
	})
}

describe('account.remove', () => {
	const fetchMock = vi.fn<typeof fetch>()

	beforeEach(() => {
		vi.stubGlobal('fetch', fetchMock)
		vi.stubEnv('CLERK_SECRET_KEY', 'sk_test_example')
		fetchMock.mockResolvedValue(new Response(null, { status: 200 }))
	})
	afterEach(() => {
		vi.unstubAllGlobals()
		vi.unstubAllEnvs()
		fetchMock.mockReset()
		vi.restoreAllMocks()
	})

	it('requires authentication', async () => {
		const t = convexTest(schema, modules)

		await expect(t.action(api.account.remove, {})).rejects.toMatchObject({
			data: { code: 'signed_out' },
		})
		expect(fetchMock).not.toHaveBeenCalled()
	})

	it("deletes the caller's data across batches, then their Clerk account, and nobody else's", async () => {
		const t = convexTest(schema, modules)
		await seed(t, 'user-a', 1100)
		await seed(t, 'user-b')

		await t
			.withIdentity({ subject: 'user-a' })
			.action(api.account.remove, {})

		expect(await countRows(t, 'user-a')).toBe(0)
		expect(await countRows(t, 'user-b')).toBe(4)
		expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
			'https://api.clerk.com/v1/users/user-a',
			{
				method: 'DELETE',
				headers: { Authorization: 'Bearer sk_test_example' },
			},
		)
	})

	it('can run again after Clerk fails or has already deleted the account', async () => {
		const t = convexTest(schema, modules)
		await seed(t, 'user-a')
		const user = t.withIdentity({ subject: 'user-a' })

		fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }))
		await expect(user.action(api.account.remove, {})).rejects.toThrow('500')

		fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }))
		await expect(user.action(api.account.remove, {})).resolves.toBeNull()
	})

	it('deletes nothing when the deployment has no Clerk key', async () => {
		vi.stubEnv('CLERK_SECRET_KEY', '')
		vi.spyOn(console, 'error').mockImplementation(() => {})
		const t = convexTest(schema, modules)
		await seed(t, 'user-a')

		await expect(
			t
				.withIdentity({ subject: 'user-a' })
				.action(api.account.remove, {}),
		).rejects.toMatchObject({
			data: {
				code: 'unavailable',
				message: "Accounts can't be deleted right now",
			},
		})
		expect(await countRows(t, 'user-a')).toBe(4)
	})
})
