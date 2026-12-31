import { stat } from 'node:fs/promises'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { readSession } from '../../auth/session'
import { COMMANDS } from '../../commands'
import { main } from '../../main'
import { CliError, EXIT } from '../../output/errors'
import { fakeIo, signedIn } from '../../testing/fakeIo'

describe('push auth', () => {
	it('logs in via device flow, stores 0600 session, checks status, and logs out', async () => {
		const { io, out, dir, backend } = await fakeIo()

		const loginCode = await main(
			['auth', 'login', '--format', 'json'],
			io,
			COMMANDS,
		)
		expect(loginCode).toBe(EXIT.ok)
		expect(out.openedUrls).toEqual([
			backend.clerk.deviceAuth.verificationUriComplete,
		])
		expect(out.stderr).toContain('ABCD-1234')
		expect(JSON.parse(out.stdout)).toEqual({
			profile: 'dev',
			userId: 'user_1',
			email: 'user@example.com',
		})
		// Tokens must never appear in stdout or stderr.
		const session = await readSession(dir, 'dev')
		expect(session).not.toBeNull()
		expect(out.stdout).not.toContain(session!.idToken)
		expect(out.stderr).not.toContain(session!.refreshToken)

		const info = await stat(join(dir, 'session.dev.json'))
		expect(info.mode & 0o777).toBe(0o600)

		out.stdout = ''
		out.stderr = ''
		const statusCode = await main(
			['auth', 'status', '--format', 'json'],
			io,
			COMMANDS,
		)
		expect(statusCode).toBe(EXIT.ok)
		expect(JSON.parse(out.stdout)).toEqual({
			profile: 'dev',
			userId: 'user_1',
			email: 'user@example.com',
		})

		out.stdout = ''
		out.stderr = ''
		const logoutCode = await main(
			['auth', 'logout', '--format', 'json'],
			io,
			COMMANDS,
		)
		expect(logoutCode).toBe(EXIT.ok)
		expect(backend.clerk.revokedTokens).toEqual([session!.refreshToken])
		expect(await readSession(dir, 'dev')).toBeNull()
	})

	it('works when no browser can be opened (SSH) and surfaces denied/expired errors', async () => {
		const { io, out, backend } = await fakeIo({ openUrlReturns: false })
		backend.clerk.pollError = new CliError(
			'auth_denied',
			'Sign-in was denied in the browser.',
		)

		const code = await main(['auth', 'login'], io, COMMANDS)
		expect(code).toBe(EXIT.failure)
		expect(out.stderr).toContain('Open this URL in a browser')
		expect(out.stderr).toContain('"code":"auth_denied"')
	})

	it('refreshes expired tokens automatically and retries once on auth failure', async () => {
		const { io, out, backend } = await signedIn()
		backend.rejectNextAuth = true

		const code = await main(
			['auth', 'status', '--format', 'json'],
			io,
			COMMANDS,
		)
		expect(code).toBe(EXIT.ok)
		expect(backend.clerk.refreshCalls).toBe(1)
		expect(JSON.parse(out.stdout).userId).toBe('user_1')
	})

	it('exits with code 2 when signed out', async () => {
		const { io, out } = await fakeIo()
		const code = await main(['auth', 'status'], io, COMMANDS)
		expect(code).toBe(EXIT.signedOut)
		expect(JSON.parse(out.stderr).error.code).toBe('signed_out')
	})
})
