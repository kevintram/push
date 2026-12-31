import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type {
	FunctionArgs,
	FunctionReference,
	FunctionReturnType,
} from 'convex/server'
import { getFunctionName } from 'convex/server'
import { convexTest } from 'convex-test'

import schema from '../../../convex/schema'
import { modules } from '../../../convex/test.setup'
import type { ClerkAuth, DeviceAuth, TokenSet } from '../auth/clerk'
import { writeSession } from '../auth/session'
import { DEV_URL } from '../config/config'
import type { Transport } from '../convex/transport'
import type { Io } from '../io'
import type { CliError } from '../output/errors'

/** Builds an unsigned JWT whose payload has `sub`, `email`, and `exp` (in seconds). */
export function makeJwt(claims: {
	sub: string
	email?: string | null
	exp: number
}): string {
	const header = Buffer.from(
		JSON.stringify({ alg: 'RS256', typ: 'JWT' }),
	).toString('base64url')
	const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
	return `${header}.${payload}.sig`
}

export class FakeClerk implements ClerkAuth {
	deviceAuth: DeviceAuth = {
		deviceCode: 'dev_code_1',
		userCode: 'ABCD-1234',
		verificationUri: 'https://clerk.test/device',
		verificationUriComplete:
			'https://clerk.test/device?user_code=ABCD-1234',
		expiresIn: 600,
		interval: 1,
	}
	pollError: CliError | null = null
	refreshError: CliError | null = null
	revokedTokens: Array<string> = []
	refreshCalls = 0
	private counter = 0
	private readonly getNow: () => number

	constructor(getNow: () => number) {
		this.getNow = getNow
	}

	nextTokens(sub = 'user_1', email = 'user@example.com'): TokenSet {
		this.counter++
		const exp = Math.floor(this.getNow() / 1000) + 3600
		return {
			idToken: makeJwt({ sub, email, exp }),
			refreshToken: `refresh_${this.counter}`,
		}
	}

	async startDeviceAuth(): Promise<DeviceAuth> {
		return this.deviceAuth
	}

	async pollDeviceToken(): Promise<TokenSet> {
		if (this.pollError) throw this.pollError
		return this.nextTokens()
	}

	async refreshTokens(
		_issuer: string,
		_clientId: string,
		_refreshToken: string,
	): Promise<TokenSet> {
		this.refreshCalls++
		if (this.refreshError) throw this.refreshError
		return this.nextTokens()
	}

	async revokeToken(
		_issuer: string,
		_clientId: string,
		refreshToken: string,
	): Promise<void> {
		this.revokedTokens.push(refreshToken)
	}
}

/**
 * In-memory Convex backend powered by `convex-test`. Validates Bearer tokens'
 * `exp` against `clock.now` and runs real Push Convex queries/mutations under
 * the JWT's `sub`/`email` identity!
 */
export class FakeBackend {
	readonly t = convexTest(schema, modules)
	readonly clock = { now: 1_798_750_000_000 }
	readonly clerk: FakeClerk
	rejectNextAuth = false

	constructor() {
		this.clerk = new FakeClerk(() => this.clock.now)
	}

	transport(): Transport {
		const resolveClient = (token?: string) => {
			if (this.rejectNextAuth) {
				this.rejectNextAuth = false
				throw new Error(
					JSON.stringify({
						code: 'InvalidAuthHeader',
						message: 'Token expired',
					}),
				)
			}
			if (!token) return this.t
			const payload = JSON.parse(
				Buffer.from(token.split('.')[1] ?? '', 'base64url').toString(
					'utf8',
				),
			) as { sub?: string; email?: string; exp?: number }
			if (
				typeof payload.exp === 'number' &&
				payload.exp * 1000 <= this.clock.now
			) {
				throw new Error(
					JSON.stringify({
						code: 'InvalidAuthHeader',
						message: 'Token expired',
					}),
				)
			}
			return this.t.withIdentity({
				subject: payload.sub ?? 'user_1',
				...(payload.email !== undefined && { email: payload.email }),
			})
		}

		return {
			query: async <Ref extends FunctionReference<'query'>>(
				ref: Ref,
				args: FunctionArgs<Ref>,
				token?: string,
			): Promise<FunctionReturnType<Ref>> => {
				void getFunctionName(ref)
				const run = resolveClient(token).query as (
					fn: Ref,
					fnArgs: FunctionArgs<Ref>,
				) => Promise<FunctionReturnType<Ref>>
				return await run(ref, args)
			},
			mutation: async <Ref extends FunctionReference<'mutation'>>(
				ref: Ref,
				args: FunctionArgs<Ref>,
				token?: string,
			): Promise<FunctionReturnType<Ref>> => {
				void getFunctionName(ref)
				const run = resolveClient(token).mutation as (
					fn: Ref,
					fnArgs: FunctionArgs<Ref>,
				) => Promise<FunctionReturnType<Ref>>
				return await run(ref, args)
			},
		}
	}
}

export async function fakeIo(
	options: {
		stdin?: string
		tty?: boolean
		openUrlReturns?: boolean
	} = {},
) {
	const dir = await mkdtemp(join(tmpdir(), 'push-cli-'))
	const backend = new FakeBackend()
	const out = { stdout: '', stderr: '', openedUrls: [] as Array<string> }
	const io: Io = {
		stdout: text => void (out.stdout += text),
		stderr: text => void (out.stderr += text),
		readStdin: async () => options.stdin ?? '',
		stdinLines: async function* () {
			yield* (options.stdin ?? '').split('\n').filter(line => line !== '')
		},
		stdinIsTTY: options.tty ?? true,
		env: { PUSH_CONFIG_DIR: dir },
		now: () => backend.clock.now,
		connect: () => backend.transport(),
		clerk: backend.clerk,
		openUrl: async url => {
			out.openedUrls.push(url)
			return options.openUrlReturns ?? true
		},
	}
	return { io, out, dir, backend }
}

export async function signedIn(options: Parameters<typeof fakeIo>[0] = {}) {
	const fake = await fakeIo(options)
	const tokens = fake.backend.clerk.nextTokens('user_1', 'user@example.com')
	await writeSession(fake.dir, 'dev', {
		url: DEV_URL,
		idToken: tokens.idToken,
		refreshToken: tokens.refreshToken,
		userId: 'user_1',
		email: 'user@example.com',
	})
	return fake
}
