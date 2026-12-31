import { type Command, type Entry, isGroup } from '../commands/command'

/*
 * `push mcp-server`: the commands as MCP tools over stdio (newline-
 * delimited JSON-RPC 2.0). Each command becomes a tool named by its path
 * (`card_list`), its flags typed properties, so tools never drift from
 * the CLI. A call runs the command itself with --format json, through the
 * same service layer, session and errors as the shell.
 */

export const PROTOCOL_VERSION = '2025-06-18'
const PROTOCOL_VERSIONS = new Set([
	PROTOCOL_VERSION,
	'2025-03-26',
	'2024-11-05',
])

/** Commands that need a terminal or manage the CLI itself. */
const NOT_TOOLS = new Set(['auth', 'completion', 'mcp-server'])

type JsonSchema = Record<string, unknown>

export type Tool = {
	name: string
	description: string
	inputSchema: JsonSchema
	path: Array<string>
	command: Command
}

/** One tool per command, from the registry. */
export function toolsFrom(entries: ReadonlyArray<Entry>): Array<Tool> {
	const tools: Array<Tool> = []
	const add = (path: Array<string>, command: Command) => {
		const properties: Record<string, JsonSchema> = {
			args: {
				type: 'array',
				items: { type: 'string' },
				description: 'Positional arguments: ids, a title, a query.',
			},
			stdin: {
				type: 'string',
				description:
					'Text the command reads for a flag set to "-", like --prompt, --answer, or --from: exact, unescaped.',
			},
		}
		if (command.fields !== undefined) {
			properties.fields = {
				type: 'string',
				description: 'Fields to return, comma-separated, or "all".',
			}
		}
		for (const [name, option] of Object.entries(command.options ?? {})) {
			properties[name] = {
				type: option.type === 'boolean' ? 'boolean' : 'string',
				description: `--${name}`,
			}
		}
		tools.push({
			name: path.join('_').replaceAll('-', '_'),
			description: `${command.summary}\n\npush ${path.join(' ')} ${command.usage}`,
			inputSchema: {
				type: 'object',
				properties,
				additionalProperties: false,
			},
			path,
			command,
		})
	}
	for (const entry of entries) {
		if (NOT_TOOLS.has(entry.name)) continue
		if (isGroup(entry)) {
			for (const command of entry.commands) {
				add([entry.name, command.name], command)
			}
		} else add([entry.name], entry)
	}
	return tools
}

/** The argv a tool call runs, before the global flags. */
export function toolArgv(
	tool: Tool,
	input: Record<string, unknown>,
): Array<string> {
	const argv = [...tool.path]
	const options = tool.command.options ?? {}
	for (const [name, value] of Object.entries(input)) {
		if (name === 'args' || name === 'stdin') continue
		if (value === undefined || value === null) continue
		if (name === 'fields' && tool.command.fields !== undefined) {
			argv.push(`--fields=${String(value)}`)
			continue
		}
		const option = options[name]
		if (option === undefined) throw new Error(`Unknown argument: ${name}`)
		if (option.type === 'boolean') {
			if (value === true) argv.push(`--${name}`)
		} else {
			argv.push(`--${name}=${String(value)}`)
		}
	}
	const args = input.args ?? []
	if (!Array.isArray(args) || !args.every(arg => typeof arg === 'string')) {
		throw new Error('args must be an array of strings')
	}
	const reads = Object.entries(input).some(
		([key, value]) => key !== 'stdin' && value === '-',
	)
	if (input.stdin !== undefined && typeof input.stdin !== 'string') {
		throw new Error('stdin must be a string')
	}
	if (input.stdin !== undefined && !reads) {
		throw new Error('stdin is read only by a flag set to "-"')
	}
	if (input.stdin === undefined && reads) {
		throw new Error('A flag set to "-" reads stdin: pass stdin')
	}
	// After `--`, so an argument starting with "-" stays an argument.
	return [...argv, '--', ...args]
}

export type Run = (
	argv: Array<string>,
	stdin: string,
) => Promise<{ code: number; stdout: string; stderr: string }>

type Request = {
	jsonrpc: '2.0'
	id?: string | number | null
	method: string
	params?: Record<string, unknown>
}

function result(id: Request['id'], value: unknown) {
	return { jsonrpc: '2.0', id, result: value }
}

function failure(id: Request['id'], code: number, message: string) {
	return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

/** The response to one message, or null for a notification. */
export async function handle(
	line: string,
	tools: ReadonlyArray<Tool>,
	run: Run,
	version: string,
): Promise<object | null> {
	let request: Request
	try {
		request = JSON.parse(line) as Request
	} catch {
		return failure(null, -32700, 'Parse error')
	}
	if (!isObject(request) || typeof request.method !== 'string') {
		return failure(
			isObject(request) ? request.id : null,
			-32600,
			'Invalid Request',
		)
	}
	const { id, method } = request
	const params = isObject(request.params) ? request.params : {}
	if (id === undefined) return null
	try {
		return await answer(id, method, params, tools, run, version)
	} catch (error) {
		return failure(id, -32603, (error as Error).message)
	}
}

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function answer(
	id: Request['id'],
	method: string,
	params: Record<string, unknown>,
	tools: ReadonlyArray<Tool>,
	run: Run,
	version: string,
): Promise<object> {
	switch (method) {
		case 'initialize':
			return result(id, {
				protocolVersion: PROTOCOL_VERSIONS.has(
					String(params.protocolVersion),
				)
					? params.protocolVersion
					: PROTOCOL_VERSION,
				capabilities: { tools: {} },
				serverInfo: { name: 'push', version },
			})
		case 'ping':
			return result(id, {})
		case 'tools/list':
			return result(id, {
				tools: tools.map(({ name, description, inputSchema }) => ({
					name,
					description,
					inputSchema,
				})),
			})
		case 'tools/call': {
			const tool = tools.find(tool => tool.name === params.name)
			if (tool === undefined) {
				return failure(
					id,
					-32602,
					`Unknown tool: ${String(params.name)}`,
				)
			}
			const input = isObject(params.arguments) ? params.arguments : {}
			let argv: Array<string>
			try {
				argv = toolArgv(tool, input)
			} catch (error) {
				return failure(id, -32602, (error as Error).message)
			}
			const output = await run(argv, String(input.stdin ?? ''))
			const ok = output.code === 0
			return result(id, {
				content: [
					{
						type: 'text',
						text: ok ? output.stdout || 'OK' : output.stderr.trim(),
					},
				],
				isError: !ok,
			})
		}
		default:
			return failure(id, -32601, `Method not found: ${method}`)
	}
}
