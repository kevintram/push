import { v } from 'convex/values'

import { internal } from './_generated/api'
import { internalMutation } from './_generated/server'
import { authedAction } from './functions'
import * as Account from './model/account'
import { convexError } from './utils/errors'

// The web app type-checks this file too, through `api`, without Node's types.
declare const process: { env: Record<string, string | undefined> }

/**
 * Deletes the caller's data, then their Clerk account. The account goes last so
 * that if this stops partway, the user can still sign in and run it again.
 *
 * AKA delete (we don't use `delete` because it's a reserved JS keyword)
 */
export const remove = authedAction({
	args: {},
	returns: v.null(),
	handler: async ctx => {
		const { userId } = ctx
		// Checked first so a deployment without the key deletes nothing.
		const clerkSecretKey = process.env.CLERK_SECRET_KEY
		if (!clerkSecretKey) {
			console.error('CLERK_SECRET_KEY is not set on this deployment')
			throw convexError(
				'unavailable',
				"Accounts can't be deleted right now",
			)
		}

		const removeData = async () => {
			let isDone = false
			while (!isDone) {
				isDone = await ctx.runMutation(
					internal.account.removeDataBatch,
					{ userId },
				)
			}
		}

		await removeData()
		await Account.deleteClerkUser(userId, clerkSecretKey)
		// Another device could add something until the account was gone.
		await removeData()
	},
})

export const removeDataBatch = internalMutation({
	args: { userId: v.string() },
	returns: v.boolean(),
	handler: async (ctx, args) =>
		await Account.removeDataBatch(ctx, args.userId),
})
