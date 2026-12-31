import type { FallbackProps } from 'react-error-boundary'

import { isSignedOutError } from '~/utils/error'

import { SignedOutPage } from './SignedOutPage'

export function ErrorPage({ error }: FallbackProps) {
	if (isSignedOutError(error)) return <SignedOutPage />

	return (
		<div role='alert'>
			<h1>Something went wrong</h1>
			<pre>{error instanceof Error ? error.message : String(error)}</pre>
		</div>
	)
}
