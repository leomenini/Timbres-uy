// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { parse } from 'yaml'
import { band, feeYaml, isTasa, listing, newer, nodePage, normYaml, parseCircular, pdfText, type Row } from './circulars.ts'

const fx = (p: string) => readFile(`harness/fixtures/poder-judicial/${p}`)
const text = async (n: number, y: number) => pdfText(await fx(`${n}-${y}.pdf`))

test('listing: the real page gives number, year, title and link; only value circulars pass the title filter', async () => {
  const rows = listing((await fx('circulares-tasa-judicial.html')).toString())
  assert.deepEqual(rows.find(r => r.n === 146), { n: 146, year: 2026, title: 'Tasa Judicial', path: '/circulares/1462026-tasa-judicial' })
  assert.equal(rows.find(r => r.n === 88)?.title, 'Tasa Judicial (cuatrimestre setiembre-diciembre/2026)')
  assert.deepEqual(rows.filter(r => isTasa(r.title)).map(r => r.n), [146, 88])
  assert.throws(() => listing('<html><body>Mantenimiento</body></html>'), /page changed/)
})

test('node page: the PDF under "Adjuntos", the title and the bajada', async () => {
  const n = nodePage((await fx('circular-146-2026.html')).toString(), 146, 2026)
  assert.equal(n.pdf, '/sites/default/files/2026-12/146-2026.pdf')
  assert.match(n.bajada, /\$ 754 \(pesos uruguayos setecientos cincuenta y cuatro\)/)
  assert.throws(() => nodePage('<span class="field field--name-title">147/2026 - Otra</span>', 146, 2026), /is not circular 146\/2026/)
  assert.throws(() => nodePage('<span class="field field--name-title">146/2026 - Tasa Judicial</span> Adjuntos', 146, 2026), /no PDF/)
  assert.throws(() => nodePage('<span class="field field--name-title">146/2026 - Tasa Judicial</span><a href="/sites/default/files/x.pdf">x</a>', 146, 2026), /no PDF/)
})

test('each real circular gives its value, period, date and CVE', async () => {
  const cases = [
    [1, 2026, 718, '2026-01-01', '2026-04-30', '2026-01-15', '008000031559DCDA7389'],
    [47, 2026, 730, '2026-05-01', '2026-08-31', '2026-04-29', '008000031618DF4D26C2'],
    [88, 2026, 742, '2026-09-01', '2026-12-31', '2026-08-10', '0080000316685B34EE1B'],
    [146, 2026, 754, '2027-01-01', '2027-04-30', '2026-12-14', '00800003172840610173'],
    [118, 2025, 712, '2025-09-01', '2025-12-31', '2025-09-08', '008000031462C8DB1CCE'],
    [62, 2025, 712, '2025-05-01', '2025-08-31', '2025-05-07', '008000030486635861D8'],
  ] as const
  for (const [n, y, amount, from, to, date, cve] of cases) {
    const p = parseCircular(await text(n, y), n, y)
    assert.deepEqual({ amount: p.amount, from: p.from, to: p.to, date: p.date, cve: p.cve }, { amount, from, to, date, cve }, `${n}/${y}`)
  }
})

test('the period comes from the body when REF has none, and the year from the body when it says one', async () => {
  const p = parseCircular(await text(146, 2026), 146, 2026)
  assert.equal(p.from, '2027-01-01')
  assert.equal(p.excerpt, 'el valor de la "Tasa Judicial" a regir para el cuatrimestre enero – abril del año 2027 asciende a $ 754 (pesos uruguayos setecientos cincuenta y cuatro)')
})

test('rejections: wrong circular, words that disagree, a period that is not four months, other circulars', async () => {
  const t = await text(146, 2026)
  assert.throws(() => parseCircular(t, 147, 2026), /is not circular 147\/2026/)
  assert.throws(() => parseCircular(t.replace('cincuenta y cuatro', 'cincuenta y cinco'), 146, 2026), /no coincide/)
  assert.throws(() => parseCircular(t.replace('$ 754', '$ 745'), 146, 2026), /no coincide/)
  assert.throws(() => parseCircular(t.replace('enero – abril', 'enero – agosto'), 146, 2026), /not a four-month period/)
  assert.throws(() => parseCircular(t.replace('cuatrimestre enero – abril', 'semestre enero – junio'), 146, 2026), /no four-month period/)
  assert.throws(() => parseCircular(t.replace('asciende a', 'queda en'), 146, 2026), /no amount sentence/)
  assert.throws(() => parseCircular(t.replace('REF: TASA JUDICIAL', 'REF: FERIA JUDICIAL'), 146, 2026), /REF is not/)
  assert.throws(() => parseCircular(t.replace(/Montevideo, .*\n/, '').replace(/Validado por el PODER JUDICIAL/, ''), 146, 2026), /no readable date/)
  assert.throws(() => parseCircular(pdfText(Buffer.from('%PDF-1.4 broken')), 146, 2026), /pdftotext failed/)
})

test('other real circulars are refused: the Ventanilla Unica one has no amount, the legalizations one is another REF', async () => {
  const [t96, t76] = [await text(96, 2026), await text(76, 2026)]
  assert.throws(() => parseCircular(t96, 96, 2026), /no amount sentence/)
  assert.throws(() => parseCircular(t76, 76, 2026), /REF is not/)
})

test('a misspelled month in the date falls back to the validation stamp', async () => {
  assert.equal(parseCircular((await text(88, 2026)).replace('agoto', 'agxto'), 88, 2026).date, '2026-08-10')
})

test('band: the same value or a small rise passes; a drop or a jump does not', () => {
  assert.ok(band(754, 754) && band(754, 766) && band(754, 829))
  assert.ok(!band(754, 753) && !band(754, 830))
})

test('newer: the rows before the last loaded circular, across pages; a page without it fails', async () => {
  const row = (n: number): Row => ({ n, year: 2027, title: 'Tasa Judicial', path: `/c/${n}` })
  const pages = [[row(9), row(8)], [row(7), row(6), row(5)]]
  assert.deepEqual((await newer({ n: 6, year: 2027 }, async i => pages[i])).map(r => r.n), [9, 8, 7])
  assert.deepEqual(await newer({ n: 9, year: 2027 }, async i => pages[i]), [])
  await assert.rejects(newer({ n: 1, year: 2027 }, async () => pages[0]), /not in the first/)
  await assert.rejects(newer({ n: 1, year: 2027 }, async () => { throw new Error('the listing has no rows') }), /no rows/)
})

test('what it writes parses as the existing files do', async () => {
  const p = parseCircular(await text(146, 2026), 146, 2026), r: Row = { n: 146, year: 2026, title: 'Tasa Judicial', path: '/circulares/1462026-tasa-judicial' }
  const fee = parse((await readFile('data/amounts/court-fee.yaml', 'utf8')) + feeYaml({ ...p, from: '2027-05-01', to: '2027-08-31', amount: 766 }, 'pj-circular-9-2027', 'sourced', 'https://x/9.pdf', 'ab', '2027-04-30T10:00:00Z'))
  assert.deepEqual(fee.amounts.at(-1), { from: '2027-05-01', to: '2027-08-31', amount: 766, source_norm: 'pj-circular-9-2027', status: 'sourced',
    evidence: { url: 'https://x/9.pdf', sha256: 'ab', excerpt: p.excerpt, captured_at: '2027-04-30T10:00:00Z', validation_code: p.cve } })
  assert.deepEqual(parse(normYaml(p, r, 'pj-circular-146-2026'), { schema: 'failsafe' })[0], {
    id: 'pj-circular-146-2026', kind: 'circular', number: '146', year: '2026', date: '2026-12-14', title: 'Tasa Judicial',
    url: 'https://www.poderjudicial.gub.uy/circulares/1462026-tasa-judicial', validation_code: '00800003172840610173' })
})
