// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import pg from 'pg'
import { exportData } from './export.ts'
import { load, readData } from './load.ts'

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

test('court fee exports its full history with inclusive dates and exact amounts', async () => {
  const courtFee = (await exportData(db)).levies.find((l: any) => l.id === 'court-fee')
  assert.equal(courtFee.basis.url, 'https://www.impo.com.uy/bases/leyes/16462-1994/149')
  assert.deepEqual(
    courtFee.amounts.map((a: any) => [a.from, a.to, a.amount, a.status, a.source.id]),
    [
      ['2026-05-01', '2026-08-31', '730.00', 'verified', 'pj-circular-47-2026'],
      ['2026-09-01', '2026-12-31', '742.00', 'verified', 'pj-circular-88-2026'],
      ['2027-01-01', '2027-04-30', '754.00', 'verified', 'pj-circular-146-2026'],
    ],
  )
})
