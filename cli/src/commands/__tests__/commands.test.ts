import { describe, expect, it } from 'vitest'

import { COMMANDS } from '../../commands'
import { main } from '../../main'
import { EXIT } from '../../output/errors'
import { signedIn } from '../../testing/fakeIo'

describe('push commands end-to-end (convex-test)', () => {
	it('runs collection, section, card, bulk create, rep, views, search, and safe deletes', async () => {
		const { io, out } = await signedIn({
			stdin: [
				'{"prompt":"Bulk Q1","answer":"Bulk A1"}',
				'{"prompt":"Bulk Q2","answer":"Bulk A2"}',
			].join('\n'),
		})

		const run = async (argv: Array<string>) => {
			out.stdout = ''
			out.stderr = ''
			const code = await main(
				['--format', 'json', '--today', '2026-12-31', ...argv],
				io,
				COMMANDS,
			)
			return {
				code,
				stdout: out.stdout,
				stderr: out.stderr,
				json: out.stdout ? JSON.parse(out.stdout) : null,
			}
		}

		// Create collection & section
		const col = await run([
			'collection',
			'create',
			'Biology',
			'--description',
			'Life',
		])
		expect(col.code).toBe(EXIT.ok)
		const colId = col.json.id as string

		const sec = await run(['section', 'create', 'Cells', '--in', 'Biology'])
		expect(sec.code).toBe(EXIT.ok)
		const secId = sec.json.id as string

		// Create one card + bulk create two cards from stdin
		const c1 = await run([
			'card',
			'create',
			'--in',
			'Biology',
			'--section',
			'Cells',
			'--prompt',
			'Powerhouse?',
			'--answer',
			'Mitochondria',
		])
		expect(c1.code).toBe(EXIT.ok)
		const card1Id = c1.json.id as string

		const dryBulk = await run([
			'card',
			'create',
			'--in',
			'Biology',
			'--from',
			'-',
			'--dry-run',
		])
		expect(dryBulk.code).toBe(EXIT.ok)
		expect(dryBulk.json).toEqual({ count: 2, valid: true })

		const bulk = await run([
			'card',
			'create',
			'--in',
			'Biology',
			'--from',
			'-',
		])
		expect(bulk.code).toBe(EXIT.ok)
		expect(bulk.json).toHaveLength(2)

		// List & count
		const countRes = await run([
			'card',
			'list',
			'--in',
			'Biology',
			'--count',
		])
		expect(countRes.code).toBe(EXIT.ok)
		expect(countRes.json).toEqual({ count: 3 })

		// Flag & check flagged view
		expect((await run(['card', 'flag', 'add', card1Id])).code).toBe(EXIT.ok)
		const flagged = await run(['flagged'])
		expect(flagged.code).toBe(EXIT.ok)
		expect(flagged.json).toHaveLength(1)
		expect(flagged.json[0].id).toBe(card1Id)

		// New view
		const newCards = await run(['new', '-n', '2'])
		expect(newCards.code).toBe(EXIT.ok)
		expect(newCards.json).toHaveLength(2)

		// Record a rep and verify delete protection (--dry-run and --force)
		const repRes = await run([
			'rep',
			'create',
			card1Id,
			'--rating',
			'good',
			'--guess',
			'Mitochondria',
		])
		expect(repRes.code).toBe(EXIT.ok)
		expect(repRes.json.dueDateAfter).toBeTruthy()

		const dryDel = await run(['card', 'delete', card1Id, '--dry-run'])
		expect(dryDel.code).toBe(EXIT.ok)
		expect(dryDel.json).toEqual({ cards: 1, reps: 1 })

		const blockedDel = await run(['card', 'delete', card1Id])
		expect(blockedDel.code).toBe(EXIT.failure)
		expect(JSON.parse(blockedDel.stderr).error.code).toBe('force_required')

		const forcedDel = await run(['card', 'delete', card1Id, '--force'])
		expect(forcedDel.code).toBe(EXIT.ok)

		// Convert section to subcollection
		const converted = await run(['section', 'convert', secId])
		expect(converted.code).toBe(EXIT.ok)
		expect(converted.json).toHaveLength(1)

		// Search
		const searchRes = await run([
			'search',
			'Biology',
			'--type',
			'collection',
		])
		expect(searchRes.code).toBe(EXIT.ok)
		expect(searchRes.json[0].id).toBe(colId)

		// Collection delete dry-run & delete (no reps left!)
		const colDry = await run([
			'collection',
			'delete',
			'Biology',
			'--dry-run',
		])
		expect(colDry.code).toBe(EXIT.ok)
		expect(colDry.json).toEqual({ collections: 2, cards: 2, reps: 0 })

		const colDel = await run(['collection', 'delete', 'Biology'])
		expect(colDel.code).toBe(EXIT.ok)
	})
})
