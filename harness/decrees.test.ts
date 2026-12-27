// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { parse } from 'yaml'
import { bpc, courtTax, fromWords, legalizations, money, walk, type Decree } from './decrees.ts'
import type { Doc } from './lib.ts'

const decree = async (n: number, year: number): Promise<Decree> => {
  const raw = await readFile(`harness/fixtures/impo/decreto-${n}-${year}.json`)
  const doc: Doc = { url: `https://www.impo.com.uy/bases/decretos/${n}-${year}?json=true`, raw, contentType: 'application/json', sha: 'abc', fetchedAt: '2027-01-20T13:00:00Z' }
  return { n, year, doc, json: JSON.parse(new TextDecoder('latin1').decode(raw)) }
}
const data = async (f: string) => parse(await readFile(f, 'utf8'))

test('amounts in words and figures', () => {
  assert.equal(fromWords('dos mil setecientos cincuenta y siete'), 2757)
  assert.equal(fromWords('dos millones trescientos doce mil setecientos sesenta y nueve'), 2312769)
  assert.equal(fromWords('pesos uruguayos seis mil ochocientos sesenta y cuatro'), 6864)
  assert.equal(fromWords('ciento veintiún mil'), 121000)
  assert.ok(Number.isNaN(fromWords('dos mil y pico')))
  assert.equal(money('1:161.396'), 1161396)
  assert.equal(money('1.190'), 1190)
})

test('legalizations: each real decree follows the one before, by its IPC', async () => {
  const file = 'data/amounts/wills-and-legalizations-stamp.yaml', d = await data(file)
  for (const [n, y, from, to, amount] of [[4, 2026, '2026-01-01', '2026-06-30', '2680'], [157, 2026, '2026-07-01', '2026-12-31', '2757']] as const) {
    const id = `decree-${n}-${y}`, all = d.amounts.filter((a: any) => a.source_norm !== id && a.from < from)
    const [c] = legalizations(await decree(n, y), { read: () => ({ amounts: all }) })
    assert.deepEqual([c.from, c.to, c.value, c.status, c.checks], [from, to, amount, 'sourced', []], id)
    assert.match(c.yaml, new RegExp(`el que será de \\$ ${Number(amount).toLocaleString('es-UY')} \\(pesos uruguayos`))
  }
})

test('legalizations: a value off its IPC or a gap in the periods is only proposed', async () => {
  const d157 = await decree(157, 2026)
  const [off] = legalizations(d157, { read: () => ({ amounts: [{ to: '2026-06-30', amount: 2600 }] }) })
  assert.equal(off.status, 'proposed')
  assert.match(off.checks.join(), /2600 · 1.02858 = 2674.31, el decreto dice 2757/)
  const [gap] = legalizations(d157, { read: () => ({ amounts: [{ to: '2026-05-31', amount: 2680 }] }) })
  assert.match(gap.checks.join(), /no sigue al período anterior/)
})

const deflate = (v: any, r: number) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'lower' ? x : Math.round(Number(x) / r)]))
// 2025 as if every value were the 2026 one without its IPC (4,09 %), and the 2025 periods closing on December 31.
const courtTax2025 = async (r: number) => {
  const read = new Map<string, any>()
  for (const f of ['brackets/court-tax', 'brackets/court-tax-rent-demand']) {
    const p = (await data(`data/${f}.yaml`)).periods[0]
    read.set(`data/${f}.yaml`, { periods: [{ to: '2025-12-31', rows: p.rows.map((x: any) => deflate(x, r)) }] })
  }
  for (const f of ['amounts/court-tax-no-estimate-peace-court', 'amounts/court-tax-no-estimate', 'amounts/court-tax-eviction']) {
    const a = (await data(`data/${f}.yaml`)).amounts[0]
    read.set(`data/${f}.yaml`, { amounts: [{ to: '2025-12-31', amount: Math.round(a.amount / r) }] })
  }
  return { read: (f: string) => read.get(f) }
}

test('court tax: the real 2026 decree yields the five levies, with literal excerpts', async () => {
  const out = courtTax(await decree(3, 2026), await courtTax2025(1.0409))
  assert.deepEqual(out.map(c => [c.levy, c.from, c.to, c.value]), [
    ['court-tax', '2026-01-01', '2026-12-31', '7 tramos'], ['court-tax-no-estimate-peace-court', '2026-01-01', '2026-12-31', '130'],
    ['court-tax-no-estimate', '2026-01-01', '2026-12-31', '789'], ['court-tax-rent-demand', '2026-01-01', '2026-12-31', '3 tramos'],
    ['court-tax-eviction', '2026-01-01', '2026-12-31', '388']])
  assert.deepEqual(out.map(c => [c.status, c.checks]), Array(5).fill(['sourced', []]))
  assert.match(out[0].yaml, /computed_check: "IPC 4,09 %: 15 de 15 coinciden"/)
  const loaded = (await data('data/brackets/court-tax.yaml')).periods[0].rows
  const rows = [...out[0].yaml.matchAll(/- \{ (.*) \}/g)].map(m => Object.fromEntries(m[1].split(', ').map(kv => kv.split(': ')).map(([k, v]) => [k, Number(v)])))
  assert.deepEqual(rows, loaded)
  assert.match(out[3].yaml, /\{ lower: 13835, amount: 388 \}/)
  assert.match(out[1].yaml, /excerpt: "Los asuntos no susceptibles de estimación pecuniaria: Juzgados de Paz 130"/)
  assert.match(out[4].yaml, /excerpt: "Literal B\) Intimación de desalojo 388"/)
})

test('court tax: values that did not move with the IPC are only proposed', async () => {
  const out = courtTax(await decree(3, 2026), await courtTax2025(1))
  assert.ok(out.every(c => c.status === 'proposed'), out.map(c => c.status).join())
  assert.match(out[0].checks.join('\n'), /IPC|tramo 1 upper/)
})

test('BPC: the 2026 decree follows 2025; a stale or lower previous value fails loudly', async () => {
  const d = await decree(11, 2026)
  const ok = bpc(d, { read: () => [{ series: 'BPC', effective_month: '2025-01', value: 6576 }] })
  assert.match(ok[0].yaml, /effective_month: 2026-01\n  value: 6864\n  norm: decree-11-2026/)
  assert.throws(() => bpc(d, { read: () => [{ series: 'BPC', effective_month: '2024-01', value: 6177 }] }), /anterior es de 2024-01/)
  assert.throws(() => bpc(d, { read: () => [{ series: 'BPC', effective_month: '2025-01', value: 7000 }] }), /no es mayor/)
})

test('walk finds the frontier past gaps, reads back over late decrees and skips the known ones', async () => {
  const exists = new Set([...Array(300).keys()].map(n => n + 1).filter(n => n !== 295 && !(n > 290 && n < 300)))
  exists.add(295); for (const n of [301, 302, 311]) exists.add(n)
  const titles: Record<number, string> = { 295: 'ACTUALIZACION DEL TIMBRE REGISTRO DE TESTAMENTOS', 311: 'ACTUALIZACION DE MONTOS DEL IMPUESTO JUDICIAL', 290: 'FIJACION DE UR' }
  const asked: number[] = []
  const fetch = async (n: number) => (asked.push(n), exists.has(n) ? { n, year: 2026, doc: {} as Doc, json: { nombreNorma: titles[n] ?? 'OTRA' } } : null)
  const found = await walk(260, new Set([260, 290]), fetch)
  assert.deepEqual(found.map(d => d.n), [295, 311])
  assert.ok(!asked.includes(290) || asked.indexOf(290) < 10, 'known decrees are not read in the window')
})
