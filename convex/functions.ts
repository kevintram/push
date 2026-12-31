import {
	customAction,
	customCtx,
	customMutation,
	customQuery,
} from 'convex-helpers/server/customFunctions'

import { action, mutation, query } from './_generated/server'
import { requireIdentity } from './model/auth'

// Build every public query, mutation and action from these, so none can run signed out.
// Lint rejects the plain `query`, `mutation` and `action` in other files. It
// leaves `httpAction` alone, since webhooks have no signed-in user.

export const authedQuery = customQuery(
	query,
	customCtx(async ctx => ({ userId: (await requireIdentity(ctx)).subject })),
)

export const authedMutation = customMutation(
	mutation,
	customCtx(async ctx => ({ userId: (await requireIdentity(ctx)).subject })),
)

export const authedAction = customAction(
	action,
	customCtx(async ctx => ({ userId: (await requireIdentity(ctx)).subject })),
)
