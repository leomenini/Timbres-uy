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

test('norms list the levies that cite them, by role', async () => {
  const { norms } = await exportData(db)
  const circular = norms.find((n: any) => n.id === 'pj-circular-88-2026')
  assert.deepEqual(circular.cited_by, [{ levy: 'court-fee', role: 'amount', article: null }])
  const law = norms.find((n: any) => n.id === 'law-16462')
  assert.ok(law.cited_by.some((c: any) => c.levy === 'court-fee' && c.role === 'basis' && c.article === '149'))
  assert.equal(law.articles[0].url, 'https://www.impo.com.uy/bases/leyes/16462-1994/149')
})

const cell = (sheets: any[], sheet: string, name: string, heading: string) =>
  sheets.find((s) => s.sheet === sheet).rows.find((r: any) => r.name === name).cells.find((c: any) => c.heading === heading)
const periods = (c: any) => c.periods.map((p: any) => [p.from, p.to, p.amount, p.computed])

test('vicésima minimum is 0.15 x the BPC in force and ends with the BPC year', async () => {
  const { sheets } = await exportData(db)
  assert.deepEqual(periods(cell(sheets, 'lawyers', 'Demandas letradas, civil, familia', 'vicesima')), [
    ['2026-01-01', '2026-12-31', '1030.00', true],
  ])
})

test('montepío: the published amount for a quantity wins; otherwise 19 % of the fee rounded up', async () => {
  const { sheets } = await exportData(db)
  assert.deepEqual(periods(cell(sheets, 'notaries', 'Título de motos', 'montepio')), [
    ['2026-01-01', '2026-06-30', '2100.00', true],
    ['2026-07-01', '2026-12-31', '2191.00', false],
  ])
  assert.deepEqual(periods(cell(sheets, 'notaries', 'Carta poder automotor', 'montepio')), [
    ['2026-01-01', '2026-06-30', '1400.00', true],
    ['2026-07-01', '2026-12-31', '1460.00', true],
  ])
})

test('sheets keep printed rows first, then added rows', async () => {
  const { sheets } = await exportData(db)
  for (const s of sheets) {
    const origins = s.rows.map((r: any) => r.origin)
    assert.deepEqual(origins, [...origins].sort((a: string, b: string) => (a === b ? 0 : a === 'printed' ? -1 : 1)))
  }
})

test('cells carry their typed fields and rows their gaps (D-020)', async () => {
  const { sheets, levies } = await exportData(db)
  const row = (sheet: string, id: string) => sheets.find((s: any) => s.sheet === sheet).rows.find((r: any) => r.id === id)
  const stamp = row('lawyers', 'ld-main-lawsuit').cells.find((c: any) => c.heading === 'professional-stamp')
  assert.deepEqual([stamp.applies, stamp.exemptions], ['verified', ['exemption-notaries-cjppu-general-filing']])
  assert.equal(row('lawyers', 'add-ld-criminal-proceedings').cells.find((c: any) => c.heading === 'professional-stamp').applies, 'unconfirmed')
  assert.equal(row('public', 'pub-medical-prescriptions').cells[0].printed_amount, '170.00')
  assert.deepEqual(row('notaries', 'not-registry-urgent').gaps, [{ levy: null, reason: 'no_source', description: 'Tasa registral', review: ['R12'] }])
  const vicesima = levies.find((l: any) => l.id === 'vicesima')
  assert.equal(vicesima.exemptions.find((e: any) => e.id === 'exemption-notaries-vicesima').status, 'unconfirmed')
  assert.deepEqual(levies.find((l: any) => l.id === 'court-tax-no-estimate-peace-court').courts, ['peace-court'])
})
