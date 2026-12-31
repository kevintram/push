import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

import { DateTime } from 'luxon'

import { type ClerkAuth, httpClerkAuth } from './auth/clerk'
import { httpTransport, type Transport } from './convex/transport'

/** The process edges `push` touches, injectable for tests. */
export type Io = {
	stdout: (text: string) => void
	stderr: (text: string) => void
	/** All of stdin, as text. */
	readStdin: () => Promise<string>
	/** Stdin a line at a time, as it arrives (for `mcp-server`). */
	stdinLines: () => AsyncIterable<string>
	stdinIsTTY: boolean
	env: Record<string, string | undefined>
	/** The time, in ms: when tokens expire. */
	now: () => number
	/** Requests to a Convex deployment. */
	connect: (url: string) => Transport
	/** Clerk OAuth device flow, refresh, and revoke. */
	clerk: ClerkAuth
	/** Opens a URL in the user's browser; returns false when unavailable (e.g. SSH). */
	openUrl: (url: string) => Promise<boolean>
}

export function processIo(): Io {
	return {
		stdout: text => void process.stdout.write(text),
		stderr: text => void process.stderr.write(text),
		readStdin: async () => {
			const chunks: Array<Buffer> = []
			for await (const chunk of process.stdin)
				chunks.push(chunk as Buffer)
			return Buffer.concat(chunks).toString('utf8')
		},
		stdinLines: () =>
			createInterface({ input: process.stdin, crlfDelay: Infinity }),
		stdinIsTTY: process.stdin.isTTY === true,
		env: process.env,
		now: () => DateTime.now().toMillis(),
		connect: httpTransport,
		clerk: httpClerkAuth(),
		openUrl: url => openInBrowser(url, process.env),
	}
}

function isSshSession(env: Record<string, string | undefined>): boolean {
	return Boolean(env.SSH_CONNECTION || env.SSH_CLIENT || env.SSH_TTY)
}

async function openInBrowser(
	url: string,
	env: Record<string, string | undefined>,
): Promise<boolean> {
	if (isSshSession(env)) return false
	const cmd =
		process.platform === 'darwin'
			? 'open'
			: process.platform === 'win32'
				? 'cmd'
				: 'xdg-open'
	const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url]
	return await new Promise<boolean>(resolve => {
		try {
			const child = spawn(cmd, args, {
				stdio: 'ignore',
				detached: true,
			})
			child.once('error', () => resolve(false))
			child.once('spawn', () => {
				child.unref()
				resolve(true)
			})
		} catch {
			resolve(false)
		}
	})
}
