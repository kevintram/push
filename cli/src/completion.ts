import type { ParseArgsOptionsConfig } from 'node:util'

import { type Entry, isGroup, named } from './commands/command'
import { usageError } from './output/errors'
import { FORMATS } from './output/render'

/*
 * Shell completion. The scripts `push completion <shell>` prints are thin:
 * they ask `push __complete <words so far>` for candidates, so completion
 * follows the real command tree and never goes stale.
 */

export const SHELLS = ['bash', 'zsh', 'fish'] as const

/** Candidates for the word after `words`: commands, then flags. */
export function complete(
	given: ReadonlyArray<string>,
	entries: ReadonlyArray<Entry>,
	globalOptions: ParseArgsOptionsConfig,
): Array<string> {
	const words = rejoin(given)
	const flags = (options: ParseArgsOptionsConfig) =>
		Object.keys(options).map(name => `--${name}`)
	let level: ReadonlyArray<Entry> = entries
	let options = globalOptions
	let command: string | undefined
	for (const [i, word] of words.entries()) {
		if (word.startsWith('-')) {
			const option = options[word.replace(/^-+/, '')]
			if (option?.type !== 'string' || word.includes('=')) continue
			if (i === words.length - 1) {
				return word === '--format' ? [...FORMATS] : []
			}
			continue
		}
		// The value of a flag before it, as in `--profile dev`.
		const previous = words[i - 1]?.replace(/^-+/, '')
		if (previous !== undefined && options[previous]?.type === 'string') {
			continue
		}
		if (command !== undefined) continue
		const entry = named<Entry>(level, word)
		if (entry === undefined) return []
		if (isGroup(entry)) {
			level = entry.commands
			continue
		}
		command = entry.name
		options = { ...globalOptions, ...entry.options }
	}
	if (command === 'completion' && words.at(-1) === 'completion') {
		return [...SHELLS]
	}
	if (command !== undefined) return flags(options)
	return [...level.map(entry => entry.name), ...flags(globalOptions)]
}

/**
 * Bash splits `--profile=dev` into `--profile`, `=`, `dev`: join them back.
 * A trailing `--format =` stays `--format`, so its values are offered.
 */
function rejoin(words: ReadonlyArray<string>): Array<string> {
	const joined: Array<string> = []
	for (let i = 0; i < words.length; i++) {
		const word = words[i]!
		if (word.startsWith('--') && words[i + 1] === '=') {
			const value = words[i + 2]
			joined.push(value === undefined ? word : `${word}=${value}`)
			i += 2
		} else joined.push(word)
	}
	return joined
}

export function completionScript(shell: string): string {
	switch (shell) {
		case 'bash':
			return `# push completion for bash: eval "$(push completion bash)"
_push() {
	local cur=\${COMP_WORDS[COMP_CWORD]}
	local words=("\${COMP_WORDS[@]:1:COMP_CWORD-1}")
	local IFS=$'\\n'
	COMPREPLY=($(compgen -W "$(push __complete "\${words[@]}" 2>/dev/null)" -- "$cur"))
}
complete -o default -F _push push
`
		case 'zsh':
			return `#compdef push
# push completion for zsh: eval "$(push completion zsh)"
_push() {
	local -a candidates
	candidates=(\${(f)"$(push __complete \${words[2,CURRENT-1]} 2>/dev/null)"})
	compadd -a candidates
}
compdef _push push
`
		case 'fish':
			return `# push completion for fish: push completion fish | source
complete -c push -f -a '(push __complete (commandline -opc)[2..-1] 2>/dev/null)'
`
		default:
			throw usageError(`Shells: ${SHELLS.join(', ')}`)
	}
}
