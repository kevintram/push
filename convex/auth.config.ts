import type { AuthConfig } from 'convex/server'

const clerkIssuerDomain = process.env.CLERK_JWT_ISSUER_DOMAIN!

// Public OAuth client IDs for `push` CLI, keyed by Clerk issuer domain.
// Public client IDs are not secrets; keying by issuer keeps deploys working
// on environments whose CLI OAuth app has not been created yet (Convex fails
// a deploy if auth.config.ts reads an unset process.env variable).
const CLI_CLIENT_IDS: Record<string, string> = {
	'https://cheerful-snake-32.clerk.accounts.dev': 'JjXLqwlV8efdqtUD',
}

const cliClientId = CLI_CLIENT_IDS[clerkIssuerDomain]

export default {
	providers: [
		{
			domain: clerkIssuerDomain,
			applicationID: 'convex',
		},
		...(cliClientId
			? [
					{
						domain: clerkIssuerDomain,
						applicationID: cliClientId,
					},
				]
			: []),
	],
} satisfies AuthConfig
