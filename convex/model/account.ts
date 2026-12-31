import type { MutationCtx } from '../_generated/server'

// Well under Convex's limit on how much one mutation can read and write.
const BATCH_SIZE = 500

/**
 * Deletes up to `BATCH_SIZE` of the user's documents. Returns whether none are
 * left.
 */
export async function removeDataBatch(
	ctx: MutationCtx,
	userId: string,
): Promise<boolean> {
	// Contents before their containers, so stopping partway leaves nothing
	// that points at a deleted document.
	for (const table of ['reps', 'cards', 'sections', 'collections'] as const) {
		const rows = await ctx.db
			.query(table)
			.withIndex('by_ownerId', q => q.eq('ownerId', userId))
			.take(BATCH_SIZE)
		if (rows.length === 0) continue

		for (const row of rows) {
			await ctx.db.delete(row._id)
		}
		return false
	}

	return true
}

export async function deleteClerkUser(
	userId: string,
	secretKey: string,
): Promise<void> {
	const response = await fetch(
		`https://api.clerk.com/v1/users/${encodeURIComponent(userId)}`,
		{
			method: 'DELETE',
			headers: { Authorization: `Bearer ${secretKey}` },
		},
	)

	// Already gone means an earlier run got this far.
	if (!response.ok && response.status !== 404) {
		throw new Error(`Clerk could not delete the user: ${response.status}`)
	}
}
