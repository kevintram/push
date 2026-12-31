import { main, VERSION } from '../main'
import { handle, toolsFrom } from '../mcp/server'
import type { Command, Entry } from './command'

/** `push mcp-server`; `entries` is read lazily, as it includes this. */
export function mcpServer(entries: () => ReadonlyArray<Entry>): Command {
	return {
		name: 'mcp-server',
		summary: 'Serve the commands as MCP tools over stdio.',
		usage: `

Speaks MCP (JSON-RPC 2.0, a message a line) on stdin and stdout. Each
command is a tool (card list → card_list) that runs with --format json
against this profile. Sign in first with push auth login.`,
		run: async ctx => {
			const tools = toolsFrom(entries())
			const profile = [
				`--profile=${ctx.profile.name}`,
				`--url=${ctx.profile.url}`,
				`--today=${ctx.today}`,
			]
			const run = async (argv: Array<string>, stdin: string) => {
				const out = { stdout: '', stderr: '' }
				const code = await main(
					[...profile, '--format=json', ...argv],
					{
						...ctx.io,
						stdout: text => void (out.stdout += text),
						stderr: text => void (out.stderr += text),
						readStdin: async () => stdin,
						stdinIsTTY: false,
						openUrl: async () => false,
					},
					entries(),
				)
				return { code, ...out }
			}
			for await (const line of ctx.io.stdinLines()) {
				if (line.trim() === '') continue
				const response = await handle(line, tools, run, VERSION)
				if (response !== null)
					ctx.io.stdout(`${JSON.stringify(response)}\n`)
			}
		},
	}
}
