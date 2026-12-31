import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { DateTime } from 'luxon'

import { assertIsoDate } from '../../../shared/date'
import { CliError, usageError } from '../output/errors'

/*
 * Which deployment `push` talks to, and what "today" is. Profiles live in
 * ~/.config/push/config.json; `dev` is built in and the default until prod
 * OAuth is set up (KEV-1217).
 */

export const DEV_URL = 'https://savory-tortoise-514.convex.cloud'
export const DEV_CLERK_ISSUER = 'https://cheerful-snake-32.clerk.accounts.dev'
export const DEV_CLERK_CLIENT_ID = 'JjXLqwlV8efdqtUD'

export const DEFAULT_PROFILE = 'dev'

export type ProfileConfig = {
	url: string
	clerkIssuer?: string
	clerkClientId?: string
}

const BUILT_IN: Record<string, ProfileConfig> = {
	dev: {
		url: DEV_URL,
		clerkIssuer: DEV_CLERK_ISSUER,
		clerkClientId: DEV_CLERK_CLIENT_ID,
	},
}

export type ConfigFile = {
	defaultProfile?: string
	profiles?: Record<string, ProfileConfig>
}

export type Profile = {
	name: string
	url: string
	clerkIssuer?: string
	clerkClientId?: string
}

/** `$PUSH_CONFIG_DIR`, or ~/.config/push. */
export function configDir(env: Record<string, string | undefined>): string {
	return env.PUSH_CONFIG_DIR ?? join(homedir(), '.config', 'push')
}

export async function readConfig(dir: string): Promise<ConfigFile> {
	const path = join(dir, 'config.json')
	let text: string
	try {
		text = await readFile(path, 'utf8')
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
		throw error
	}
	let config: unknown
	try {
		config = JSON.parse(text)
	} catch {
		throw new CliError('config', `${path} is not valid JSON`)
	}
	if (!isConfigFile(config)) {
		throw new CliError(
			'config',
			`${path} must look like {"defaultProfile":"dev","profiles":{"dev":{"url":"https://…"}}}`,
		)
	}
	return config
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isProfileConfig(value: unknown): value is ProfileConfig {
	if (!isRecord(value) || typeof value.url !== 'string') return false
	if (
		value.clerkIssuer !== undefined &&
		typeof value.clerkIssuer !== 'string'
	) {
		return false
	}
	if (
		value.clerkClientId !== undefined &&
		typeof value.clerkClientId !== 'string'
	) {
		return false
	}
	return true
}

function isConfigFile(value: unknown): value is ConfigFile {
	if (!isRecord(value)) return false
	const { defaultProfile, profiles } = value
	if (defaultProfile !== undefined && typeof defaultProfile !== 'string') {
		return false
	}
	if (profiles === undefined) return true
	return isRecord(profiles) && Object.values(profiles).every(isProfileConfig)
}

/** Profile names become file names: session.<profile>.json. */
const PROFILE_NAME = /^[a-z0-9][a-z0-9._-]*$/i

function profileEntry(
	config: ConfigFile,
	name: string,
): ProfileConfig | undefined {
	const builtIn = Object.hasOwn(BUILT_IN, name) ? BUILT_IN[name] : undefined
	const configured =
		config.profiles && Object.hasOwn(config.profiles, name)
			? config.profiles[name]
			: undefined
	if (configured === undefined) return builtIn
	return { ...builtIn, ...configured }
}

/** HTTPS, or HTTP to this machine (a local backend). */
function checkUrl(url: string): void {
	const parsed = URL.canParse(url) ? new URL(url) : undefined
	const local = ['localhost', '127.0.0.1', '[::1]'].includes(
		parsed?.hostname ?? '',
	)
	if (
		parsed === undefined ||
		!(
			parsed.protocol === 'https:' ||
			(parsed.protocol === 'http:' && local)
		)
	) {
		throw usageError(`Not an https:// deployment URL: ${url}`)
	}
}

/**
 * `--profile`, else the config's default, else `DEFAULT_PROFILE`. `--url`
 * overrides the profile's URL; given alone, it names its own profile after
 * the host, so its session never lands in (or reads) another profile's file.
 */
export function profileName(
	config: ConfigFile,
	flags: { profile?: string; url?: string },
): string {
	if (flags.profile !== undefined) return flags.profile
	if (flags.url !== undefined && URL.canParse(flags.url)) {
		const host = new URL(flags.url).host
		const sanitized = host
			.replaceAll('[', '')
			.replaceAll(']', '')
			.replaceAll(':', '_')
		return /^[a-z0-9]/i.test(sanitized) ? sanitized : `host_${sanitized}`
	}
	return config.defaultProfile ?? DEFAULT_PROFILE
}

export function resolveProfile(
	config: ConfigFile,
	flags: { profile?: string; url?: string },
): Profile {
	const name = profileName(config, flags)
	if (!PROFILE_NAME.test(name)) {
		throw usageError(`Not a profile name: "${name}"`)
	}
	const entry = profileEntry(config, name)
	const url = flags.url ?? entry?.url
	if (url === undefined) {
		throw usageError(
			`Unknown profile "${name}". Add profiles.${name}.url to config.json, or pass --url`,
		)
	}
	checkUrl(url)
	return {
		name,
		url,
		...(entry?.clerkIssuer !== undefined && {
			clerkIssuer: entry.clerkIssuer,
		}),
		...(entry?.clerkClientId !== undefined && {
			clerkClientId: entry.clerkClientId,
		}),
	}
}

/** `--today`, else the local calendar day. */
export function resolveToday(flag: string | undefined): string {
	if (flag === undefined) return DateTime.now().toISODate()!
	try {
		assertIsoDate(flag)
	} catch {
		throw usageError(`--today is not a YYYY-MM-DD date: ${flag}`)
	}
	return flag
}
