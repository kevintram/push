import { parseArgs, type ParseArgsOptionsConfig } from 'node:util'

import {
	type Command,
	type Context,
	type Entry,
	type Group,
	isGroup,
	named,
	type Parsed,
} from './commands/command'
import { complete } from './completion'
import {
	configDir,
	DEFAULT_PROFILE,
	profileName,
	readConfig,
	resolveProfile,
	resolveToday,
} from './config/config'
import { PushClient } from './convex/client'
import type { Io } from './io'
import { CliError, errorLine, EXIT, usageError } from './output/errors'
import { selectFields } from './output/fields'
import { FORMATS, parseFormat } from './output/render'

export const VERSION = '0.1.0'

/** Flags every command takes, before or after its name. */
const GLOBAL_OPTIONS = {
	format: { type: 'string' },
	fields: { type: 'string' },
	profile: { type: 'string' },
	url: { type: 'string' },
	today: { type: 'string' },
	help: { type: 'boolean', short: 'h' },
} satisfies ParseArgsOptionsConfig

const GLOBAL_HELP = `Global flags:
  --format ${FORMATS.join('|')}   Output format (default: tsv)
  --fields f1,f2      Fields to print, or all
  --profile <name>    Deployment profile (default: ${DEFAULT_PROFILE})
  --url <url>         Convex deployment URL, overriding the profile's
  --today YYYY-MM-DD  The day "today" means (default: the local date)

Exit codes: 0 ok, 1 failure or conflict, 2 signed out, 64 bad usage.
Errors print {"error":{"code","message","profile"}} to stderr.`

/**
 * Splits the command path (`card list`) out of argv. Global flags may come
 * before it; the path is the first one or two bare words.
 */
function findCommand(
	argv: ReadonlyArray<string>,
	entries: ReadonlyArray<Entry>,
): {
	path: Array<string>
	command?: Command
	group?: Group
	rest: Array<string>
} {
	const rest = [...argv]
	const path: Array<string> = []
	let group: Group | undefined
	for (let i = 0; i < rest.length; ) {
		const token = rest[i]!
		if (token === '--') break
		if (token.startsWith('-')) {
			const name = token.replace(/^--?/, '')
			const option = GLOBAL_OPTIONS[name as keyof typeof GLOBAL_OPTIONS]
			i += option?.type === 'string' ? 2 : 1
			continue
		}
		const entry = named<Entry>(group?.commands ?? entries, token)
		if (entry === undefined) {
			throw usageError(
				`Unknown command "${[...path, token].join(' ')}". Run push --help`,
			)
		}
		path.push(entry.name)
		rest.splice(i, 1)
		if (!isGroup(entry)) return { path, command: entry, group, rest }
		group = entry
	}
	return { path, group, rest }
}

function topHelp(entries: ReadonlyArray<Entry>): string {
	const width = Math.max(0, ...entries.map(entry => entry.name.length))
	const lines = entries.map(
		entry => `  ${entry.name.padEnd(width)}  ${entry.summary}`,
	)
	return `push — the Push command line

Usage: push <command> [flags]

Commands:
${lines.join('\n')}

${GLOBAL_HELP}
`
}

function groupHelp(group: Group) {
	const width = Math.max(
		...group.commands.map(command => command.name.length),
	)
	const lines = group.commands.map(
		command => `  ${command.name.padEnd(width)}  ${command.summary}`,
	)
	return `Usage: push ${group.name} <command> [flags]

Commands:
${lines.join('\n')}
`
}

function commandHelp(path: ReadonlyArray<string>, command: Command): string {
	return `${command.summary}

Usage: push ${path.join(' ')} ${command.usage}

${GLOBAL_HELP}
`
}

/**
 * `--opt value` → `--opt=value` for string options, as getopt reads them:
 * the next word is the value even when it starts with "-" (`--prompt -`),
 * which parseArgs would otherwise refuse as ambiguous.
 */
function attachValues(
	args: ReadonlyArray<string>,
	options: ParseArgsOptionsConfig,
	optional: Command['optionalValues'] = {},
): Array<string> {
	const attached: Array<string> = []
	for (let i = 0; i < args.length; i++) {
		const token = args[i]!
		if (token === '--') {
			attached.push(...args.slice(i))
			break
		}
		const name = token.startsWith('--')
			? token.slice(2)
			: Object.entries(options).find(
					([, option]) =>
						option.short !== undefined &&
						token === `-${option.short}`,
				)?.[0]
		const takesValue =
			name !== undefined && options[name]?.type === 'string'
		const maybe = name === undefined ? undefined : optional[name]
		if (maybe !== undefined) {
			const next = args[i + 1]
			const value =
				next !== undefined && maybe.accepts(next)
					? args[++i]
					: maybe.default
			attached.push(`--${name}=${value}`)
		} else if (takesValue && i + 1 < args.length) {
			attached.push(`--${name}=${args[++i]}`)
		} else {
			attached.push(token)
		}
	}
	return attached
}

function parse(command: Command, rest: Array<string>): Parsed {
	for (const name of Object.keys(command.options ?? {})) {
		if (Object.hasOwn(GLOBAL_OPTIONS, name)) {
			throw new Error(`${command.name} redefines the global --${name}`)
		}
	}
	const options = { ...GLOBAL_OPTIONS, ...command.options }
	try {
		const { values, positionals } = parseArgs({
			args: attachValues(rest, options, command.optionalValues),
			options,
			allowPositionals: true,
			strict: true,
		})
		return { values, positionals }
	} catch (error) {
		throw usageError((error as Error).message)
	}
}

/** Runs `push` with `argv` and returns its exit code. */
export async function main(
	argv: ReadonlyArray<string>,
	io: Io,
	entries: ReadonlyArray<Entry>,
): Promise<number> {
	// Named in every error line, so a prod mistake never looks like dev.
	let profile: string | null = null
	try {
		// For the completion scripts: no config, no network.
		if (argv[0] === '__complete') {
			const candidates = complete(argv.slice(1), entries, GLOBAL_OPTIONS)
			io.stdout(candidates.map(word => `${word}\n`).join(''))
			return EXIT.ok
		}
		const { path, command, group, rest } = findCommand(argv, entries)
		if (command === undefined) {
			const wantsHelp = rest.includes('--help') || rest.includes('-h')
			if (rest.includes('--version')) {
				io.stdout(`push ${VERSION}\n`)
				return EXIT.ok
			}
			const help = group ? groupHelp(group) : topHelp(entries)
			if (wantsHelp) {
				io.stdout(help)
				return EXIT.ok
			}
			// The error line first, so a caller parsing stderr as JSON still can.
			const what = group ? `push ${group.name}` : 'push'
			io.stderr(errorLine(usageError(`${what} needs a command`), null))
			io.stderr(help)
			return EXIT.usage
		}
		// After parsing, so `--prompt -h` is a prompt, not a request for help.
		const parsed = parse(command, rest)
		if (parsed.values.help) {
			io.stdout(commandHelp(path, command))
			return EXIT.ok
		}
		const values = parsed.values as Record<string, string | undefined>
		const dir = configDir(io.env)
		const config = await readConfig(dir)
		const flags = { profile: values.profile, url: values.url }
		profile = profileName(config, flags)
		const resolved = resolveProfile(config, flags)
		const ctx: Context = {
			io,
			configDir: dir,
			profile: resolved,
			today: resolveToday(values.today),
			format: parseFormat(values.format),
			fields: command.fields
				? selectFields(values.fields, command.fields)
				: noFields(values.fields),
			client: new PushClient({
				profile: resolved,
				configDir: dir,
				transport: io.connect(resolved.url),
				clerk: io.clerk,
				now: io.now,
			}),
		}
		await command.run(ctx, parsed)
		return EXIT.ok
	} catch (error) {
		const cliError =
			error instanceof CliError
				? error
				: new CliError(
						'internal',
						error instanceof Error ? error.message : String(error),
					)
		io.stderr(errorLine(cliError, profile))
		return cliError.exitCode
	}
}

/** A command that prints no records takes no --fields. */
function noFields(spec: string | undefined): Array<string> {
	if (spec !== undefined) throw usageError('This command takes no --fields')
	return []
}
