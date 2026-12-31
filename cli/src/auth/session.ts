import { randomBytes } from 'node:crypto'
import {
	chmod,
	link,
	mkdir,
	open,
	readFile,
	rename,
	rm,
	stat,
	unlink,
} from 'node:fs/promises'
import { join } from 'node:path'

import { DateTime } from 'luxon'

import { CliError } from '../output/errors'

/*
 * The signed-in session, one file per profile: ~/.config/push/session.<profile>.json,
 * readable only by the user. Writes go to a temp file renamed into place, so
 * a killed run never leaves half a token behind. Refreshes hold a per-profile
 * lock, so two runs never spend the same refresh token: Clerk rotates refresh
 * tokens on every use and revokes a session whose old refresh token is reused.
 */

export type Session = {
	/** The deployment the tokens belong to. */
	url: string
	idToken: string
	refreshToken: string
	userId: string
	email: string | null
}

function sessionPath(dir: string, profile: string) {
	return join(dir, `session.${profile}.json`)
}

function isSession(value: unknown): value is Session {
	if (typeof value !== 'object' || value === null) return false
	const session = value as Record<string, unknown>
	return (
		['url', 'idToken', 'refreshToken', 'userId'].every(
			key => typeof session[key] === 'string',
		) &&
		(session.email === null || typeof session.email === 'string')
	)
}

/** The stored session; `null` when there is none, or it is unreadable. */
export async function readSession(
	dir: string,
	profile: string,
): Promise<Session | null> {
	let text: string
	try {
		text = await readFile(sessionPath(dir, profile), 'utf8')
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
		throw error
	}
	try {
		const session: unknown = JSON.parse(text)
		return isSession(session) ? session : null
	} catch {
		return null
	}
}

export async function writeSession(
	dir: string,
	profile: string,
	session: Session,
): Promise<void> {
	await mkdir(dir, { recursive: true, mode: 0o700 })
	const path = sessionPath(dir, profile)
	const temp = `${path}.${randomBytes(6).toString('hex')}.tmp`
	try {
		const file = await open(temp, 'wx', 0o600)
		try {
			await file.writeFile(`${JSON.stringify(session, null, '\t')}\n`)
			await file.sync()
		} finally {
			await file.close()
		}
		// `open`'s mode is masked by the umask; make sure.
		await chmod(temp, 0o600)
		await rename(temp, path)
	} catch (error) {
		await rm(temp, { force: true })
		throw error
	}
}

export async function removeSession(dir: string, profile: string) {
	await rm(sessionPath(dir, profile), { force: true })
}

/**
 * A lock file with no owner written yet is abandoned after this long: its
 * creator writes the owner right after creating it.
 */
export const LOCK_UNOWNED_MS = 5_000
/** How long to wait for another run's lock. */
export const LOCK_TIMEOUT_MS = 15_000

function isAlive(pid: number): boolean {
	try {
		process.kill(pid, 0)
		return true
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === 'EPERM'
	}
}

/**
 * The owner written in a held lock (`<pid> <nonce>`) when the lock is
 * abandoned: its process is gone, or it never got an owner. A live owner's
 * lock is never broken, however long it is held; waiters time out instead.
 * `undefined` when the lock is held, or already released.
 */
async function abandonedOwner(path: string): Promise<string | undefined> {
	try {
		const [owner, info] = await Promise.all([
			readFile(path, 'utf8'),
			stat(path),
		])
		const pid = Number.parseInt(owner, 10)
		if (Number.isInteger(pid) && pid > 0) {
			return isAlive(pid) ? undefined : owner
		}
		const age = DateTime.now().toMillis() - info.mtimeMs
		return age > LOCK_UNOWNED_MS ? owner : undefined
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
		throw error
	}
}

/**
 * Removes an abandoned lock, unless another run broke it and took a new one
 * since we looked: the lock is moved aside atomically, and put back if what
 * was moved isn't what we judged abandoned.
 */
async function breakLock(path: string, owner: string): Promise<void> {
	const aside = `${path}.${randomBytes(6).toString('hex')}.broken`
	try {
		await rename(path, aside)
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
		throw error
	}
	if ((await readFile(aside, 'utf8')) !== owner) {
		await link(aside, path).catch(() => {})
	}
	await unlink(aside)
}

/** Runs `fn` holding the profile's lock, waiting for another run's. */
export async function withSessionLock<T>(
	dir: string,
	profile: string,
	fn: () => Promise<T>,
	timeoutMs = LOCK_TIMEOUT_MS,
): Promise<T> {
	await mkdir(dir, { recursive: true, mode: 0o700 })
	const path = join(dir, `session.${profile}.lock`)
	const owner = `${process.pid} ${randomBytes(8).toString('hex')}`
	const deadline = performance.now() + timeoutMs
	for (;;) {
		try {
			const file = await open(path, 'wx', 0o600)
			await file.writeFile(owner)
			await file.close()
			break
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
		}
		const abandoned = await abandonedOwner(path)
		if (abandoned !== undefined) {
			await breakLock(path, abandoned)
			continue
		}
		if (performance.now() > deadline) {
			throw new CliError(
				'locked',
				`Another push run holds the ${profile} session lock (${path})`,
			)
		}
		await new Promise(resolve => setTimeout(resolve, 50))
	}
	try {
		return await fn()
	} finally {
		// Only our own lock: never one another run took after breaking ours.
		const current = await readFile(path, 'utf8').catch(() => undefined)
		if (current === owner) await unlink(path).catch(() => {})
	}
}
