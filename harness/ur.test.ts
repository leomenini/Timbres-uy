// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { parse } from 'yaml'
import { BAND, checkDecree, nextMonth, parseValores, prevMonth, referenceMonth, variation } from './ur.ts'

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

const decree = JSON.parse(new TextDecoder('latin1').decode(await readFile('harness/fixtures/impo/decreto-299-2026.json')))
const nov = { month: '2026-11', value: '1948.97', decree: { number: '299', year: '2026' } }

test('a real UR decree passes, with its date and reference month', () => {
  assert.deepEqual(checkDecree(nov, decree), { id: 'decree-299-2026', url: 'https://www.impo.com.uy/bases/decretos/299-2026',
    title: 'FIJACION DE UR, URA, IPC, CRA. OCTUBRE 2026', ref: '2026-10', date: '2026-11-25' })
})

test('bad decrees are rejected: login page, other norm, wrong month, value not in its text, odd value format', () => {
  assert.throws(() => checkDecree(nov, {}), /not a UR decree/)
  assert.throws(() => checkDecree(nov, { ...decree, nombreNorma: 'ACTUALIZACION DEL TIMBRE REGISTRO DE TESTAMENTOS' }), /not a UR decree/)
  assert.throws(() => checkDecree({ ...nov, month: '2026-12' }, decree), /reference month/)
  assert.throws(() => checkDecree({ ...nov, value: '1948.98' }, decree), /doesn't contain \$ 1\.948,98/)
  assert.throws(() => checkDecree({ ...nov, value: '1948' }, decree), /unexpected UR value/)
})

test('a changed or empty page yields no rows instead of wrong ones', () => {
  assert.deepEqual(parseValores('', [2026]), [])
  assert.deepEqual(parseValores('<html>Acceso no válido</html>', [2026]), [])
  assert.deepEqual(parseValores(html.replaceAll('TABLA DEL AÑO', 'TABLA'), [2026]), [])
  const noThousands = html.replace('$ 1.948,97', '$ 1948,97')
  assert.equal(parseValores(noThousands, [2026]).find(r => r.month === '2026-11')?.value, '1948.97')
})

test('the variation band holds over every month of IMPO since 2005', () => {
  const rows = parseValores(html, Array.from({ length: 22 }, (_, i) => 2005 + i))
  assert.ok(rows.length > 250)
  assert.deepEqual(variation(rows[0], rows.slice(1)), [])
})

test('a jump out of the band or a missing month is flagged', () => {
  const nov = { month: '2026-11', value: '1948.97' }
  assert.equal(nextMonth('2026-12'), '2027-01')
  assert.deepEqual(variation(nov, [{ month: '2026-12', value: '1951.01' }]), [])
  assert.match(variation(nov, [{ month: '2026-12', value: '19510.10' }])[0], /2026-12: 901,05 % respecto de 2026-11 .* fuera de la banda de -2,00 % a 10,00 %/)
  assert.match(variation(nov, [{ month: '2026-12', value: String(1948.97 * (1 + BAND.min) - 1) }])[0], /fuera de la banda/)
  assert.deepEqual(variation(nov, [{ month: '2027-01', value: '1955.00' }]), ['2027-01 no sigue a 2026-11: falta un mes'])
})
