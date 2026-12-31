import { completionScript, SHELLS } from '../completion'
import { usageError } from '../output/errors'
import type { Command } from './command'

export const completion: Command = {
	name: 'completion',
	summary: 'Print a shell completion script.',
	usage: `${SHELLS.join('|')}

  bash: eval "$(push completion bash)"   (in ~/.bashrc)
  zsh:  eval "$(push completion zsh)"    (in ~/.zshrc, after compinit)
  fish: push completion fish | source    (in config.fish)`,
	run: async (ctx, { positionals }) => {
		if (positionals.length !== 1) throw usageError('Give one shell')
		ctx.io.stdout(completionScript(positionals[0]!))
	},
}
