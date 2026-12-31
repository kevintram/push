import type { ParseArgsOptionsConfig } from 'node:util'

import type { Profile } from '../config/config'
import type { PushClient } from '../convex/client'
import type { Io } from '../io'
import type { FieldSet } from '../output/fields'
import type { Format } from '../output/render'

/** What every command runs with, after the global flags are read. */
export type Context = {
	io: Io
	configDir: string
	profile: Profile
	today: string
	format: Format
	/** The fields to print: `--fields`, checked against the command's. */
	fields: Array<string>
	/** Authenticated requests to the profile's deployment. */
	client: PushClient
}

export type Parsed = {
	values: Record<string, string | boolean | Array<string> | undefined>
	positionals: Array<string>
}

export type Command = {
	name: string
	aliases?: ReadonlyArray<string>
	summary: string
	/** Usage lines after `push <path>`, and anything else `--help` shows. */
	usage: string
	options?: ParseArgsOptionsConfig
	optionalValues?: Record<
		string,
		{ default: string; accepts: (token: string) => boolean }
	>
	/** The fields of the records it prints; without, `--fields` is refused. */
	fields?: FieldSet
	run: (ctx: Context, parsed: Parsed) => Promise<void>
}

/** A noun with subcommands: `push card list`. */
export type Group = {
	name: string
	aliases?: ReadonlyArray<string>
	summary: string
	commands: ReadonlyArray<Command>
}

export type Entry = Command | Group

export function isGroup(entry: Entry): entry is Group {
	return 'commands' in entry
}

export function named<
	T extends { name: string; aliases?: ReadonlyArray<string> },
>(entries: ReadonlyArray<T>, name: string): T | undefined {
	return entries.find(
		entry => entry.name === name || entry.aliases?.includes(name),
	)
}
