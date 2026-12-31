import { CliError } from '../output/errors'

/*
 * Clerk OAuth 2.0 Device Authorization Grant (RFC 8628) + token refresh and
 * revocation. Uses the ID token (Plan A), whose `aud` is the CLI's public
 * client ID and whose `sub` is the Clerk user ID.
 */

export const OAUTH_SCOPES = 'openid email offline_access'
export const OAUTH_TIMEOUT_MS = 30_000

export type DeviceAuth = {
	deviceCode: string
	userCode: string
	verificationUri: string
	verificationUriComplete: string
	expiresIn: number
	interval: number
}

export type TokenSet = {
	idToken: string
	refreshToken: string
}

export type IdTokenClaims = {
	sub: string
	email: string | null
	exp: number
}

export type ClerkAuth = {
	startDeviceAuth: (issuer: string, clientId: string) => Promise<DeviceAuth>
	pollDeviceToken: (
		issuer: string,
		clientId: string,
		device: DeviceAuth,
	) => Promise<TokenSet>
	refreshTokens: (
		issuer: string,
		clientId: string,
		refreshToken: string,
	) => Promise<TokenSet>
	revokeToken: (
		issuer: string,
		clientId: string,
		refreshToken: string,
	) => Promise<void>
}

export function decodeIdToken(token: string): IdTokenClaims {
	try {
		const payload = JSON.parse(
			Buffer.from(token.split('.')[1] ?? '', 'base64url').toString(
				'utf8',
			),
		) as Record<string, unknown>
		const sub = typeof payload.sub === 'string' ? payload.sub : ''
		const email = typeof payload.email === 'string' ? payload.email : null
		const exp = typeof payload.exp === 'number' ? payload.exp * 1000 : 0
		return { sub, email, exp }
	} catch {
		return { sub: '', email: null, exp: 0 }
	}
}

function asRecord(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: {}
}

function readTokenSet(body: Record<string, unknown>): TokenSet {
	const idToken = body.id_token
	const refreshToken = body.refresh_token
	if (typeof idToken !== 'string' || typeof refreshToken !== 'string') {
		throw new CliError(
			'request_failed',
			'Clerk returned an incomplete token response',
		)
	}
	return { idToken, refreshToken }
}

export function httpClerkAuth(
	options: {
		fetch?: typeof fetch
		sleep?: (ms: number) => Promise<void>
		now?: () => number
	} = {},
): ClerkAuth {
	const doFetch =
		options.fetch ??
		((input, init) =>
			fetch(input, {
				...init,
				signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS),
			}))
	const sleep =
		options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)))
	const now = options.now ?? (() => performance.now())

	async function postForm(
		url: string,
		params: Record<string, string>,
	): Promise<{ status: number; body: Record<string, unknown> }> {
		let response: Response
		try {
			response = await doFetch(url, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/x-www-form-urlencoded',
				},
				body: new URLSearchParams(params),
			})
		} catch (error) {
			throw new CliError(
				'request_failed',
				`Could not reach Clerk: ${error instanceof Error ? error.message : String(error)}`,
			)
		}
		const text = await response.text()
		let body: Record<string, unknown> = {}
		if (text.trim() !== '') {
			try {
				body = asRecord(JSON.parse(text))
			} catch {
				body = {}
			}
		}
		return { status: response.status, body }
	}

	return {
		async startDeviceAuth(issuer, clientId) {
			const base = issuer.replace(/\/$/, '')
			const { status, body } = await postForm(
				`${base}/oauth/device_authorization`,
				{ client_id: clientId, scope: OAUTH_SCOPES },
			)
			if (status < 200 || status >= 300) {
				const desc =
					typeof body.error_description === 'string'
						? body.error_description
						: typeof body.error === 'string'
							? body.error
							: `HTTP ${status}`
				throw new CliError(
					'request_failed',
					`Failed to start sign-in: ${desc}`,
				)
			}
			const deviceCode = body.device_code
			const userCode = body.user_code
			const verificationUri = body.verification_uri
			const verificationUriComplete =
				typeof body.verification_uri_complete === 'string'
					? body.verification_uri_complete
					: typeof verificationUri === 'string'
						? verificationUri
						: undefined
			if (
				typeof deviceCode !== 'string' ||
				typeof userCode !== 'string' ||
				typeof verificationUri !== 'string' ||
				verificationUriComplete === undefined
			) {
				throw new CliError(
					'request_failed',
					'Clerk returned an incomplete device authorization response',
				)
			}
			return {
				deviceCode,
				userCode,
				verificationUri,
				verificationUriComplete,
				expiresIn:
					typeof body.expires_in === 'number' ? body.expires_in : 600,
				interval: typeof body.interval === 'number' ? body.interval : 5,
			}
		},

		async pollDeviceToken(issuer, clientId, device) {
			const base = issuer.replace(/\/$/, '')
			let intervalMs = Math.max(1, device.interval) * 1000
			const deadline = now() + device.expiresIn * 1000

			for (;;) {
				if (now() >= deadline) {
					throw new CliError(
						'auth_expired',
						'Sign-in code expired. Run push auth login again.',
					)
				}
				await sleep(intervalMs)
				const { status, body } = await postForm(`${base}/oauth/token`, {
					grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
					device_code: device.deviceCode,
					client_id: clientId,
				})
				if (status >= 200 && status < 300) {
					return readTokenSet(body)
				}
				const err = typeof body.error === 'string' ? body.error : ''
				if (err === 'authorization_pending') continue
				if (err === 'slow_down') {
					intervalMs += 5_000
					continue
				}
				if (err === 'access_denied') {
					throw new CliError(
						'auth_denied',
						'Sign-in was denied in the browser.',
					)
				}
				if (err === 'expired_token') {
					throw new CliError(
						'auth_expired',
						'Sign-in code expired. Run push auth login again.',
					)
				}
				const desc =
					typeof body.error_description === 'string'
						? body.error_description
						: err || `HTTP ${status}`
				throw new CliError('request_failed', `Sign-in failed: ${desc}`)
			}
		},

		async refreshTokens(issuer, clientId, refreshToken) {
			const base = issuer.replace(/\/$/, '')
			const { status, body } = await postForm(`${base}/oauth/token`, {
				grant_type: 'refresh_token',
				refresh_token: refreshToken,
				client_id: clientId,
			})
			if (status >= 200 && status < 300) {
				return readTokenSet(body)
			}
			const err = typeof body.error === 'string' ? body.error : ''
			if (err === 'invalid_grant' || status === 400 || status === 401) {
				throw new CliError(
					'signed_out',
					'Your session has expired or was revoked',
				)
			}
			const desc =
				typeof body.error_description === 'string'
					? body.error_description
					: err || `HTTP ${status}`
			throw new CliError(
				'request_failed',
				`Token refresh failed: ${desc}`,
			)
		},

		async revokeToken(issuer, clientId, refreshToken) {
			const base = issuer.replace(/\/$/, '')
			const { status, body } = await postForm(
				`${base}/oauth/token/revoke`,
				{
					token: refreshToken,
					token_type_hint: 'refresh_token',
					client_id: clientId,
				},
			)
			if (status >= 200 && status < 300) return
			const desc =
				typeof body.error_description === 'string'
					? body.error_description
					: typeof body.error === 'string'
						? body.error
						: `HTTP ${status}`
			throw new CliError(
				'request_failed',
				`Token revocation failed: ${desc}`,
			)
		},
	}
}
