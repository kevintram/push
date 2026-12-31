import { describe, expect, it } from 'vitest'

import { COMMANDS } from '../commands'
import { complete, completionScript } from '../completion'
import { main } from '../main'
import { handle, toolsFrom } from '../mcp/server'
import { EXIT } from '../output/errors'
import { fakeIo, signedIn } from '../testing/fakeIo'

describe('completion & mcp-server', () => {
	it('prints shell completion scripts and completes commands/flags', () => {
		expect(completionScript('bash')).toContain('_push')
		expect(completionScript('zsh')).toContain('#compdef push')
		expect(completionScript('fish')).toContain('complete -c push')
		expect(
			complete(['card'], COMMANDS, { format: { type: 'string' } }),
		).toContain('create')
		expect(
			complete(['completion'], COMMANDS, { format: { type: 'string' } }),
		).toEqual(['bash', 'zsh', 'fish'])
	})

	it('exposes every command except auth, completion, and mcp-server as MCP tools', async () => {
		const tools = toolsFrom(COMMANDS)
		const names = tools.map(t => t.name)
		expect(names).toContain('due')
		expect(names).toContain('card_create')
		expect(names).toContain('collection_list')
		expect(names).not.toContain('auth_login')
		expect(names).not.toContain('completion')
		expect(names).not.toContain('mcp_server')

		const { io, out } = await signedIn()
		const init = await handle(
			JSON.stringify({
				jsonrpc: '2.0',
				id: 1,
				method: 'initialize',
				params: { protocolVersion: '2025-06-18' },
			}),
			tools,
			async () => ({ code: 0, stdout: '', stderr: '' }),
			'0.1.0',
		)
		expect(init).toMatchObject({
			result: { serverInfo: { name: 'push', version: '0.1.0' } },
		})

		const call = await handle(
			JSON.stringify({
				jsonrpc: '2.0',
				id: 2,
				method: 'tools/call',
				params: { name: 'collection_list', arguments: {} },
			}),
			tools,
			async argv => {
				out.stdout = ''
				out.stderr = ''
				const code = await main(
					['--format=json', ...argv],
					io,
					COMMANDS,
				)
				return { code, stdout: out.stdout, stderr: out.stderr }
			},
			'0.1.0',
		)
		expect(call).toMatchObject({
			result: {
				isError: false,
				content: [{ type: 'text', text: '[]\n' }],
			},
		})
	})

	it('shows help and exits 64 on unknown commands', async () => {
		const { io, out } = await fakeIo()
		expect(await main(['--help'], io, COMMANDS)).toBe(EXIT.ok)
		expect(out.stdout).toContain('push — the Push command line')

		out.stdout = ''
		out.stderr = ''
		expect(await main(['nope'], io, COMMANDS)).toBe(EXIT.usage)
		expect(JSON.parse(out.stderr).error.code).toBe('usage')
	})
})
