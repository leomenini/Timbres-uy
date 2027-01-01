// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { expiring, expiringPayments, PREFIX, readPeriods } from './expiry.ts'

const files = await readPeriods()
const payments = await readPeriods('data', [['payments', 'payments']])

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

test('payments: the hybrid court fee periods that ended on 2026-12-31 are covered by the nationwide one from 2027-01-01', () => {
  assert.deepEqual(expiringPayments(payments, new Map(), '2026-12-30'), [])
})

test('payments: a scope that ends with nothing after it opens one issue per levy and date; the same scope or the whole country later covers it', () => {
  const p = (rows: object[]) => [{ levy: 'f', file: 'data/payments/f.yaml', rows: rows as any }]
  const a = { from: '2026-01-01', to: '2026-12-31', scope: 'Montevideo', method: 'mixed', source_norm: 'r1', status: 'sourced' }
  const b = { ...a, scope: 'Interior' }
  const [i, ...rest] = expiringPayments(p([a, b]), new Map([['f', 'Tasa']]), '2026-12-28')
  assert.equal(rest.length, 0)
  assert.equal(i.title, `${PREFIX}forma de pago de Tasa (\`f\`), hasta 2026-12-31`)
  assert.match(i.body, /- Montevideo: `mixed`, `r1` \(sourced\)\.\n- Interior:/)
  assert.deepEqual(expiringPayments(p([a, { ...a, from: '2027-01-01', to: undefined }]), new Map(), '2026-12-28'), [])
  assert.deepEqual(expiringPayments(p([a, b, { from: '2027-01-01', method: 'electronic' }]), new Map(), '2026-12-28'), [])
  assert.deepEqual(expiringPayments(p([a]), new Map(), '2026-12-23'), [])
})
