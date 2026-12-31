import { convexTest } from 'convex-test'
import { describe, expect, it } from 'vitest'

import { api } from './_generated/api'
import schema from './schema'
import { modules } from './test.setup'

describe('viewer.get', () => {
	it('returns the signed-in user id and email', async () => {
		const t = convexTest(schema, modules)
		const authed = t.withIdentity({
			subject: 'user_1',
			email: 'kevin@example.com',
		})

		expect(await authed.query(api.viewer.get, {})).toEqual({
			userId: 'user_1',
			email: 'kevin@example.com',
		})
	})

	it('returns null when the identity has no email', async () => {
		const t = convexTest(schema, modules)
		const authed = t.withIdentity({ subject: 'user_2' })

		expect(await authed.query(api.viewer.get, {})).toEqual({
			userId: 'user_2',
			email: null,
		})
	})

	it('rejects signed-out callers with signed_out', async () => {
		const t = convexTest(schema, modules)

		await expect(t.query(api.viewer.get, {})).rejects.toThrow(
			"You've been signed out",
		)
	})
})
