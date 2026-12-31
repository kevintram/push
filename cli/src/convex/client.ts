import type {
	FunctionArgs,
	FunctionReference,
	FunctionReturnType,
} from 'convex/server'
import { ConvexError } from 'convex/values'

import { type ClerkAuth, decodeIdToken, type DeviceAuth } from '../auth/clerk'
import {
	readSession,
	removeSession,
	type Session,
	withSessionLock,
	writeSession,
} from '../auth/session'
import type { Profile } from '../config/config'
import { CliError, usageError } from '../output/errors'
import type { Transport } from './transport'

/*
 * Authenticated calls for one profile. The ID token is refreshed before it
 * expires and, once, when the server says the caller is signed out; a refresh
 * takes the profile's lock so concurrent runs share one rotation.
 */

/** Refresh this long before the token's `exp`, for clock skew and latency. */
export const EXPIRY_SKEW_MS = 30_000

/** The token's `exp` in ms, or 0 when it can't be read (refresh it). */
export function tokenExpiresAt(token: string): number {
	return decodeIdToken(token).exp
}

export function notSignedIn(profile: string, why = 'Not signed in') {
	return new CliError(
		'signed_out',
		`${why}. Run: push auth login --profile ${profile}`,
	)
}

/** Any failed request as a `CliError`, keeping the server's code. */
export function toCliError(error: unknown): CliError {
	if (error instanceof CliError) return error
	if (error instanceof ConvexError) {
		const data: unknown = error.data
		if (typeof data === 'string') return new CliError('error', data)
		if (
			typeof data === 'object' &&
			data !== null &&
			'code' in data &&
			'message' in data &&
			typeof data.code === 'string' &&
			typeof data.message === 'string'
		) {
			return new CliError(data.code, data.message)
		}
	}
	const message = error instanceof Error ? error.message : String(error)
	// An id that isn't one of the table's fails argument validation before
	// any function runs: to the user, that item doesn't exist.
	const badId = /Value: "([^"]*)"\nValidator: v\.id\("(\w+)"\)/.exec(message)
	if (message.includes('ArgumentValidationError') && badId) {
		const [, value, table] = badId
		return new CliError(
			'not_found',
			`No ${table!.replace(/s$/, '')} has the id ${value}`,
		)
	}
	// Convex turns a token down before any function runs, with its own
	// `{ code, message }` JSON as the message (`InvalidAuthHeader`, `NoAuthProvider`, …).
	const platform = parsePlatformError(message)
	if (platform !== undefined && /auth|token/i.test(platform.code)) {
		return new CliError('signed_out', platform.message)
	}
	return new CliError('request_failed', message)
}

function parsePlatformError(
	message: string,
): { code: string; message: string } | undefined {
	try {
		const parsed: unknown = JSON.parse(message)
		if (
			typeof parsed === 'object' &&
			parsed !== null &&
			'code' in parsed &&
			'message' in parsed &&
			typeof parsed.code === 'string' &&
			typeof parsed.message === 'string'
		) {
			return { code: parsed.code, message: parsed.message }
		}
	} catch {}
	return undefined
}

function isSignedOut(error: unknown): boolean {
	return toCliError(error).code === 'signed_out'
}

export class PushClient {
	readonly #profile: Profile
	readonly #dir: string
	readonly #transport: Transport
	readonly #clerk: ClerkAuth
	readonly #now: () => number
	#session: Session | null | undefined

	constructor(options: {
		profile: Profile
		configDir: string
		transport: Transport
		clerk: ClerkAuth
		now: () => number
	}) {
		this.#profile = options.profile
		this.#dir = options.configDir
		this.#transport = options.transport
		this.#clerk = options.clerk
		this.#now = options.now
	}

	query<Ref extends FunctionReference<'query'>>(
		ref: Ref,
		args: FunctionArgs<Ref>,
	): Promise<FunctionReturnType<Ref>> {
		return this.#authed(token => this.#transport.query(ref, args, token))
	}

	mutation<Ref extends FunctionReference<'mutation'>>(
		ref: Ref,
		args: FunctionArgs<Ref>,
	): Promise<FunctionReturnType<Ref>> {
		return this.#authed(token => this.#transport.mutation(ref, args, token))
	}

	/** Starts Clerk device authorization for this profile. */
	async startDeviceLogin(): Promise<DeviceAuth> {
		const { clerkIssuer, clerkClientId } = this.#requireClerkConfig()
		await this.#readSameDeployment()
		return await this.#clerk.startDeviceAuth(clerkIssuer, clerkClientId)
	}

	/** Polls Clerk until approved, then stores the session under the lock. */
	async finishDeviceLogin(device: DeviceAuth): Promise<Session> {
		const { clerkIssuer, clerkClientId } = this.#requireClerkConfig()
		const tokens = await this.#clerk.pollDeviceToken(
			clerkIssuer,
			clerkClientId,
			device,
		)
		const claims = decodeIdToken(tokens.idToken)
		const session: Session = {
			url: this.#profile.url,
			idToken: tokens.idToken,
			refreshToken: tokens.refreshToken,
			userId: claims.sub,
			email: claims.email,
		}
		const { name } = this.#profile
		await withSessionLock(this.#dir, name, async () => {
			const replaced = await this.#readSameDeployment()
			await writeSession(this.#dir, name, session)
			// Signing in again revokes the session it replaces. Best effort:
			// the new session is already stored.
			if (replaced !== null) {
				await this.#clerk
					.revokeToken(
						clerkIssuer,
						clerkClientId,
						replaced.refreshToken,
					)
					.catch(() => {})
			}
		})
		this.#session = session
		return session
	}

	/** Revokes the refresh token in Clerk, then deletes the local session file. */
	async signOut(): Promise<void> {
		const { name } = this.#profile
		await withSessionLock(this.#dir, name, async () => {
			const session = await this.#readSameDeployment()
			if (session === null) return
			try {
				if (
					this.#profile.clerkIssuer !== undefined &&
					this.#profile.clerkClientId !== undefined
				) {
					await this.#clerk.revokeToken(
						this.#profile.clerkIssuer,
						this.#profile.clerkClientId,
						session.refreshToken,
					)
				}
			} finally {
				// Even if Clerk can't be reached, remove the local session file.
				await removeSession(this.#dir, name)
				this.#session = null
			}
		})
	}

	async #authed<T>(call: (token: string) => Promise<T>): Promise<T> {
		const session = await this.#current()
		try {
			return await call(session.idToken)
		} catch (error) {
			if (!isSignedOut(error)) throw toCliError(error)
		}
		// The token was turned down: maybe expired or clock skew. One refresh
		// and one retry settle which.
		const refreshed = await this.#refresh(session)
		try {
			return await call(refreshed.idToken)
		} catch (error) {
			throw toCliError(error)
		}
	}

	/** The stored session, refreshed first when its token is near expiry. */
	async #current(): Promise<Session> {
		if (this.#session === undefined) {
			this.#session = await this.#read()
		}
		if (this.#session === null) throw notSignedIn(this.#profile.name)
		if (this.#fresh(this.#session)) return this.#session
		return await this.#refresh(this.#session)
	}

	async #read(): Promise<Session | null> {
		const session = await readSession(this.#dir, this.#profile.name)
		// A session for another deployment (the profile's URL changed, or
		// --url) can't sign this one's requests.
		return session?.url === this.#profile.url ? session : null
	}

	#fresh(session: Session): boolean {
		return tokenExpiresAt(session.idToken) - EXPIRY_SKEW_MS > this.#now()
	}

	#requireClerkConfig(): { clerkIssuer: string; clerkClientId: string } {
		const { clerkIssuer, clerkClientId, name } = this.#profile
		if (clerkIssuer === undefined || clerkClientId === undefined) {
			throw new CliError(
				'config',
				`Profile "${name}" is missing clerkIssuer or clerkClientId in config.json`,
			)
		}
		return { clerkIssuer, clerkClientId }
	}

	/**
	 * Rotates `stale` under the lock. Another run may have rotated it while
	 * we waited: then its fresh session is on disk, and spending our old
	 * refresh token again would look like token reuse to Clerk.
	 */
	async #refresh(stale: Session): Promise<Session> {
		const { name } = this.#profile
		const { clerkIssuer, clerkClientId } = this.#requireClerkConfig()
		this.#session = await withSessionLock(this.#dir, name, async () => {
			const onDisk = await this.#read()
			if (onDisk === null) throw notSignedIn(name)
			if (
				onDisk.refreshToken !== stale.refreshToken &&
				this.#fresh(onDisk)
			) {
				return onDisk
			}
			let tokens
			try {
				tokens = await this.#clerk.refreshTokens(
					clerkIssuer,
					clerkClientId,
					onDisk.refreshToken,
				)
			} catch (error) {
				const cliError = toCliError(error)
				if (cliError.code === 'signed_out') {
					await removeSession(this.#dir, name)
					this.#session = null
					throw notSignedIn(
						name,
						'Your session has expired or was revoked',
					)
				}
				throw cliError
			}
			const claims = decodeIdToken(tokens.idToken)
			const session: Session = {
				url: this.#profile.url,
				idToken: tokens.idToken,
				refreshToken: tokens.refreshToken,
				userId: claims.sub || onDisk.userId,
				email: claims.email ?? onDisk.email,
			}
			await writeSession(this.#dir, name, session)
			return session
		})
		return this.#session
	}

	async #readSameDeployment(): Promise<Session | null> {
		const session = await readSession(this.#dir, this.#profile.name)
		if (session !== null && session.url !== this.#profile.url) {
			throw usageError(
				`The ${this.#profile.name} profile is signed in to ${session.url}, not ${this.#profile.url}. Use another --profile`,
			)
		}
		return session
	}
}
