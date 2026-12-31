#!/usr/bin/env bun
import { COMMANDS } from './commands'
import { processIo } from './io'
import { main } from './main'

// `push … | head` closes the pipe early: stop quietly, as Unix tools do.
process.stdout.on('error', error => {
	if ((error as NodeJS.ErrnoException).code === 'EPIPE') process.exit(0)
	throw error
})

process.exitCode = await main(process.argv.slice(2), processIo(), COMMANDS)
