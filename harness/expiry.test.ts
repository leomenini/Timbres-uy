// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { expiring, PREFIX, readPeriods } from './expiry.ts'

const files = await readPeriods()

test('the 2027-01-01 gap: the seven levies without a value after 2026-12-31', () => {
  assert.deepEqual(expiring(files, new Map(), '2026-12-27').map(i => i.levy), [
    'court-tax', 'court-tax-eviction', 'court-tax-no-estimate', 'court-tax-no-estimate-peace-court', 'court-tax-rent-demand',
    'notarial-montepio', 'wills-and-legalizations-stamp'])
})

test('nothing until a week before, and never for an open period', () => {
  assert.deepEqual(expiring(files, new Map(), '2026-12-23'), [])
  assert.deepEqual(expiring([{ levy: 'x', file: 'f', rows: [{ from: '2020-01-01' }] }], new Map(), '2030-01-01'), [])
})

test('a levy in two files expires on its latest end; the title is stable and the body says what is missing', () => {
  const two = [
    { levy: 'm', file: 'data/amounts/m.yaml', rows: [{ from: '2026-07-01', to: '2026-12-31', amount: 365, source_norm: 'n1', status: 'sourced' }] },
    { levy: 'm', file: 'data/rates/m.yaml', rows: [{ from: '2027-01-01', to: '2027-06-30', source_norm: 'n2', status: 'unconfirmed' }] },
  ]
  assert.deepEqual(expiring(two, new Map(), '2026-12-30'), [])
  const [i] = expiring(two, new Map([['m', 'Montepío']]), '2027-07-02')
  assert.equal(i.title, `${PREFIX}Montepío (\`m\`), hasta 2027-06-30`)
  assert.match(i.body, /venció el 2027-06-30 y no hay uno cargado desde el 2027-07-01/)
  assert.match(i.body, /`n2` \(unconfirmed\), en `data\/rates\/m.yaml`/)
})
