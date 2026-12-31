import { api } from '../../../convex/_generated/api'
import { usageError } from '../output/errors'
import type { FieldSet } from '../output/fields'
import { renderRow } from '../output/render'
import type { Group } from './command'

const AUTH_STATUS_FIELDS: FieldSet = {
	defaults: ['profile', 'userId', 'email'],
	all: ['profile', 'url', 'userId', 'email'],
}

export const auth: Group = {
	name: 'auth',
	summary: 'Sign in, sign out, or check who is signed in.',
	commands: [
		{
			name: 'login',
			summary: 'Sign in to Push through the browser.',
			usage: '',
			fields: AUTH_STATUS_FIELDS,
			run: async (ctx, { positionals }) => {
				if (positionals.length > 0) {
					throw usageError('auth login takes no arguments')
				}
				const device = await ctx.client.startDeviceLogin()
				const opened = await ctx.io.openUrl(
					device.verificationUriComplete,
				)
				ctx.io.stderr(
					opened
						? `Opened browser to approve sign-in.\nCode: ${device.userCode}\nURL:  ${device.verificationUriComplete}\nWaiting for approval...\n`
						: `Open this URL in a browser to approve sign-in:\n  ${device.verificationUriComplete}\nCode: ${device.userCode}\nWaiting for approval...\n`,
				)
				const session = await ctx.client.finishDeviceLogin(device)
				ctx.io.stdout(
					renderRow(
						{
							profile: ctx.profile.name,
							url: ctx.profile.url,
							userId: session.userId,
							email: session.email,
						},
						ctx.fields,
						ctx.format,
					),
				)
			},
		},
		{
			name: 'logout',
			summary: 'Revoke the refresh token and delete the local session.',
			usage: '',
			run: async (ctx, { positionals }) => {
				if (positionals.length > 0) {
					throw usageError('auth logout takes no arguments')
				}
				await ctx.client.signOut()
				ctx.io.stdout(
					renderRow(
						{ profile: ctx.profile.name, signedOut: true },
						['profile', 'signedOut'],
						ctx.format,
					),
				)
			},
		},
		{
			name: 'status',
			summary: 'Show the active profile and signed-in account.',
			usage: '',
			fields: AUTH_STATUS_FIELDS,
			run: async (ctx, { positionals }) => {
				if (positionals.length > 0) {
					throw usageError('auth status takes no arguments')
				}
				const viewer = await ctx.client.query(api.viewer.get, {})
				ctx.io.stdout(
					renderRow(
						{
							profile: ctx.profile.name,
							url: ctx.profile.url,
							userId: viewer.userId,
							email: viewer.email,
						},
						ctx.fields,
						ctx.format,
					),
				)
			},
		},
	],
}
