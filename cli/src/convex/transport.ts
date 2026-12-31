import { ConvexHttpClient } from 'convex/browser'
import type {
	FunctionArgs,
	FunctionReference,
	FunctionReturnType,
} from 'convex/server'

/** One Convex request, authenticated with `token` when given. */
export type Transport = {
	query: <Ref extends FunctionReference<'query'>>(
		ref: Ref,
		args: FunctionArgs<Ref>,
		token?: string,
	) => Promise<FunctionReturnType<Ref>>
	mutation: <Ref extends FunctionReference<'mutation'>>(
		ref: Ref,
		args: FunctionArgs<Ref>,
		token?: string,
	) => Promise<FunctionReturnType<Ref>>
}

/** No request may hang a run, or the session lock it holds, forever. */
export const REQUEST_TIMEOUT_MS = 30_000

const fetchWithTimeout: typeof fetch = (input, init) =>
	fetch(input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })

/** Plain HTTP requests: a CLI run is too short-lived for a WebSocket. */
export function httpTransport(url: string): Transport {
	const client = (token: string | undefined) => {
		const http = new ConvexHttpClient(url, {
			logger: false,
			fetch: fetchWithTimeout,
		})
		if (token !== undefined) http.setAuth(token)
		return http
	}
	return {
		query: (ref, args, token) => client(token).query(ref, args),
		mutation: (ref, args, token) => client(token).mutation(ref, args),
	}
}
