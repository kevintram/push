import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
	DEFAULT_PROFILE,
	DEV_URL,
	readConfig,
	resolveProfile,
	resolveToday,
} from '../config'

describe('config', () => {
	it('defaults to dev profile with built-in URL and Clerk config', () => {
		const profile = resolveProfile({}, {})
		expect(profile.name).toBe(DEFAULT_PROFILE)
		expect(profile.url).toBe(DEV_URL)
		expect(profile.clerkIssuer).toBeTruthy()
		expect(profile.clerkClientId).toBeTruthy()
	})

	it('reads custom profiles from config.json and supports --url', async () => {
		const dir = await mkdtemp(join(tmpdir(), 'push-cfg-'))
		await writeFile(
			join(dir, 'config.json'),
			JSON.stringify({
				defaultProfile: 'staging',
				profiles: {
					staging: { url: 'https://staging.convex.cloud' },
				},
			}),
		)
		const cfg = await readConfig(dir)
		expect(resolveProfile(cfg, {}).url).toBe('https://staging.convex.cloud')
		expect(
			resolveProfile(cfg, { url: 'http://localhost:3210' }),
		).toMatchObject({
			name: 'localhost_3210',
			url: 'http://localhost:3210',
		})
	})

	it('rejects invalid URLs, unknown profiles, and invalid --today dates', () => {
		expect(() => resolveProfile({}, { profile: 'unknown' })).toThrow(
			/Unknown profile/,
		)
		expect(() => resolveProfile({}, { url: 'http://example.com' })).toThrow(
			/Not an https:\/\//,
		)
		expect(resolveToday('2026-12-31')).toBe('2026-12-31')
		expect(() => resolveToday('2026-02-30')).toThrow(/YYYY-MM-DD/)
	})
})
