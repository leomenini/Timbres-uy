// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { checkEvidence, excerptFound, manifest } from './evidence.ts'
import { readData } from './load.ts'

// Excerpts that summarise a table instead of quoting it. Listed in docs/verificaciones-pendientes.md; don't add to it.
const PARAPHRASED = new Set([
  'amounts/court-tax-eviction.yaml #1', 'amounts/court-tax-no-estimate.yaml #1',
  'amounts/notarial-montepio.yaml #1', 'brackets/court-tax-rent-demand.yaml #1', 'brackets/court-tax.yaml #1',
])

const { checked, findings } = checkEvidence(await readData('data'), manifest(readFileSync('harness/fixtures/manifest.tsv', 'utf8')))
const by = (p: string) => findings.filter((f) => f.problem === p)

test('every sourced value whose document is a fixture matches its hash', () => assert.deepEqual(by('hash'), []))

test('every sourced excerpt is in its document, except the known paraphrases', () => {
  assert.deepEqual(by('excerpt').filter((f) => !PARAPHRASED.has(f.where)), [])
  assert.deepEqual([...PARAPHRASED].filter((w) => !by('excerpt').some((f) => f.where === w)), [], 'now literal: take it off the list')
  assert.ok(checked > 0)
})

test('sourced values without a fixture are reported', () => {
  const missing = by('no fixture')
  if (missing.length) console.warn(`sourced without a fixture (${missing.length}): ${missing.map((f) => f.where).join(', ')}`)
  console.warn(`sourced checked against their fixture: ${checked}; PDF evidence checked by hash only: ${by('pdf').length}`)
})

test('an excerpt may skip text but every part must be there', () => {
  assert.ok(excerptFound('Fíjase el valor [...] $ 1.948,97', 'fíjase el valor de la unidad reajustable $ 1.948,97 (pesos)'))
  assert.ok(!excerptFound('Fíjase el valor [...] $ 1.948,98', 'fíjase el valor de la unidad reajustable $ 1.948,97 (pesos)'))
})
