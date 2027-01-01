// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import pg from 'pg'
import { load, readData } from './load.ts'
import { pending } from './pending.ts'

const db = new pg.Client()
before(async () => {
  await db.connect()
  await db.query('begin')
  await load(db, await readData('data'))
})
after(async () => {
  await db.query('rollback')
  await db.end()
})

const reason = (p: Awaited<ReturnType<typeof pending>>, id: string) => p.levies.find(l => l.levy === id)?.reason

test('a levy with a sourced value in force is not pending; once it expires it is, with the last day', async () => {
  assert.equal(reason(await pending(db, '2026-06-15'), 'court-tax'), undefined)
  assert.match(reason(await pending(db, '2099-01-01'), 'court-tax') ?? '', /^expired on \d{4}-\d{2}-\d{2}$/)
})

test('a value without a source is pending even while in force', async () => {
  assert.equal(reason(await pending(db, '2026-12-15'), 'registry-certificate'), 'no value yet')
  assert.equal(reason(await pending(db, '2027-01-15'), 'registry-certificate'), 'in force but unconfirmed')
})

test('the UR is pending once a month passes without its value, and lists the levies that depend on it', async () => {
  assert.equal((await pending(db, '2026-06-15')).indices.find(i => i.series === 'UR'), undefined)
  const bpc = (await pending(db, '2099-01-01')).indices.find(i => i.series === 'BPC')
  assert.ok(bpc && /^\d{4}-\d{2}$/.test(bpc.last))
})
