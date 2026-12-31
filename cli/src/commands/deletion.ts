import { CliError } from '../output/errors'
import { renderRow } from '../output/render'
import type { Context } from './command'

/*
 * The one delete flow: --dry-run prints what would go and changes nothing,
 * and a delete that takes reps with it needs --force. Deletes are permanent;
 * reps hold the review history.
 *
 * Note: the counts shown before a delete are read in queries just before the
 * mutation, not in the same transaction.
 */

export const DELETE_OPTIONS = {
	'dry-run': { type: 'boolean' },
	force: { type: 'boolean' },
} as const

export const DELETE_USAGE = `--dry-run prints what would be deleted and deletes nothing.
Deleting is permanent, so a delete that removes reps needs --force.`

export function isDryRun(values: Record<string, unknown>): boolean {
	return values['dry-run'] === true
}

export function isForced(values: Record<string, unknown>): boolean {
	return values.force === true
}

export function printPreview(ctx: Context, preview: Record<string, number>) {
	ctx.io.stdout(renderRow(preview, Object.keys(preview), ctx.format))
}

export function forceRequired(reps: number): CliError {
	return new CliError(
		'force_required',
		`This delete would remove ${reps} ${reps === 1 ? 'rep' : 'reps'}: check with --dry-run, then pass --force`,
	)
}
