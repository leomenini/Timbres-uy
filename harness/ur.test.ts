// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { parse } from 'yaml'
import { parseValores, prevMonth, referenceMonth } from './ur.ts'

const html = new TextDecoder('latin1').decode(await readFile('harness/fixtures/impo/valores.html'))
const indices: any[] = parse(await readFile('data/indices.yaml', 'utf8'), { schema: 'failsafe' })

test('the IMPO table agrees with every UR loaded in data/', () => {
  const rows = new Map(parseValores(html, [2025, 2026]).map(r => [r.month, r]))
  const urs = indices.filter(i => i.series === 'UR')
  assert.ok(urs.length > 0)
  for (const u of urs) {
    const r = rows.get(u.effective_month)
    assert.ok(r, `${u.effective_month} missing from the table`)
    assert.equal(Number(r.value), Number(u.value), u.effective_month)
    assert.equal(`decree-${r.decree.number}-${r.decree.year}`, u.norm, u.effective_month)
  }
})

test('empty months are skipped', () => {
  const rows = parseValores(html, [2026])
  assert.equal(rows.at(-1)?.month, '2026-11')
  assert.ok(rows.every(r => /^\d+\.\d{2}$/.test(r.value)))
})

test('the reference month comes from the decree title and is checked against the effective month', () => {
  assert.equal(referenceMonth('FIJACION DE UR, URA, IPC, CRA. OCTUBRE 2026'), '2026-10')
  assert.equal(referenceMonth('FIJACION DE UR, URA, IPC, CRA. DICIEMBRE 2025'), '2025-12')
  assert.equal(prevMonth('2026-01'), '2025-12')
  assert.throws(() => referenceMonth('ACTUALIZACION DEL TIMBRE'))
})
