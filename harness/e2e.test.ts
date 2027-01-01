// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// End to end: each adapter runs as the workflow runs it, against a local server that serves the real documents of
// harness/fixtures, as they are or altered (a new month, a new decree, a changed page, a login page, errors). Each case
// checks the exit code, what it printed and every file it changed; what it writes must load and pass the evidence check.

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { test, type TestContext } from 'node:test'
import pg from 'pg'
import { parse } from 'yaml'
import { checkEvidence, manifest } from '../db/evidence.ts'
import { load, readData } from '../db/load.ts'
import { fromWords } from './decrees.ts'

const REPO = process.cwd()
const latin1 = (b: Buffer) => new TextDecoder('latin1').decode(b)
const fx = (p: string) => readFile(`harness/fixtures/${p}`)
const fxJson = async (p: string) => JSON.parse(latin1(await fx(p)))
const asImpo = (j: unknown): Reply => ({ type: 'application/json; charset=ISO-8859-1', body: Buffer.from(JSON.stringify(j), 'latin1') })
const LOGIN: Reply = { type: 'text/html; charset=ISO-8859-1', body: await fx('impo/negative-login-decretos-9999-2026.html') }

// --- The local server -------------------------------------------------------------------------------------------

type Reply = { status?: number; type?: string; body: Buffer | string; gzip?: boolean }
type Route = (path: string, hit: number) => Reply | undefined
async function serve(route: Route) {
  const hits = new Map<string, number>()
  const server = createServer((req, res) => {
    const n = (hits.get(req.url!) ?? 0) + 1
    hits.set(req.url!, n)
    const r = route(req.url!, n) ?? { status: 404, type: 'text/html', body: 'not found' }
    const body = r.gzip ? gzipSync(r.body) : r.body
    res.writeHead(r.status ?? 200, { 'content-type': r.type ?? 'text/html; charset=UTF-8', ...(r.gzip ? { 'content-encoding': 'gzip' } : {}) })
    res.end(body)
  })
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
  const { port } = server.address() as { port: number }
  return { origin: `http://127.0.0.1:${port}`, hits, close: () => new Promise(ok => server.close(ok)) }
}

// --- A throwaway copy of data/ and the fixtures, and running a CLI in it ----------------------------------------

// Cleanup and the database live in each test: top-level hooks can run before a file with top-level awaits is done.
async function workspace(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'harness-e2e-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await cp('data', join(dir, 'data'), { recursive: true })
  await cp('harness/fixtures', join(dir, 'harness/fixtures'), { recursive: true })
  return dir
}

async function run(dir: string, route: Route, script: string, ...args: string[]) {
  const srv = await serve(route)
  const child = spawn(process.execPath, [join(REPO, script), ...args], { cwd: dir, env: { ...process.env, HARNESS_ORIGIN: srv.origin } })
  let out = '', err = ''
  child.stdout.on('data', d => (out += d))
  child.stderr.on('data', d => (err += d))
  const code = await new Promise<number>(ok => child.on('close', ok))
  await srv.close()
  return { code, out, err, hits: srv.hits }
}

// Files under data/ and harness/fixtures/ that differ from the repo, with their new text.
async function changes(dir: string) {
  const out = new Map<string, string>()
  const walk = async (rel: string): Promise<void> => {
    for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
      const p = join(rel, e.name)
      if (e.isDirectory()) { await walk(p); continue }
      const now = await readFile(join(dir, p)), was = await readFile(p).catch(() => undefined)
      if (!was || !was.equals(now)) out.set(p, now.toString('latin1'))
    }
  }
  await walk('data')
  await walk('harness/fixtures')
  return out
}

// What the adapter wrote must load into Postgres and add no evidence problem the repo doesn't already have.
const problems = (findings: { where: string; problem: string }[]) => findings.filter(f => f.problem === 'hash' || f.problem === 'excerpt').map(f => `${f.where} ${f.problem}`).sort()
const baseline = problems(checkEvidence(await readData('data'), manifest(await readFile('harness/fixtures/manifest.tsv', 'utf8'))).findings)
async function validate(dir: string) {
  const data = await readData(join(dir, 'data')), db = new pg.Client()
  await db.connect()
  try {
    await db.query('begin')
    await load(db, data)
  } finally {
    await db.query('rollback')
    await db.end()
  }
  const fixtures = manifest(await readFile(join(dir, 'harness/fixtures/manifest.tsv'), 'utf8'))
  assert.deepEqual(problems(checkEvidence(data, fixtures, join(dir, 'harness/fixtures')).findings), baseline)
  return data
}

// --- Amounts in figures and words, as the decrees write them ----------------------------------------------------

const ONES = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco',
  'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']
const HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos']
const under1000 = (n: number): string => n === 100 ? 'cien' : [HUNDREDS[Math.floor(n / 100)], n % 100 < 30 ? ONES[n % 100] : TENS[Math.floor(n % 100 / 10)] + (n % 10 ? ` y ${ONES[n % 10]}` : '')].filter(Boolean).join(' ')
const toWords = (n: number): string => [
  n >= 2e6 ? `${under1000(Math.floor(n / 1e6))} millones` : n >= 1e6 ? 'un millón' : '',
  n % 1e6 >= 2000 ? `${under1000(Math.floor(n % 1e6 / 1000)).replace(/uno$/, 'un')} mil` : n % 1e6 >= 1000 ? 'mil' : '',
  under1000(n % 1000)].filter(Boolean).join(' ')
const thousands = (n: number) => n.toLocaleString('es-UY')
const figures = (n: number) => n >= 1e6 ? `${Math.floor(n / 1e6)}:${String(n % 1e6).padStart(6, '0').replace(/(\d{3})(\d{3})/, '$1.$2')}` : thousands(n)

test('the words helper agrees with the parser', () => {
  for (const n of [9, 21, 100, 130, 309, 754, 2812, 6864, 7138, 121000, 1161396, 2312769, 2405280]) assert.equal(fromWords(toWords(n)), n, toWords(n))
  assert.equal(figures(2312769), '2:312.769')
})

// --- UR ---------------------------------------------------------------------------------------------------------

const VALORES = '/www.impo.com.uy/valores', D320 = '/www.impo.com.uy/bases/decretos/320-2026?json=true'
const valores = await fx('impo/valores.html')
const valoresText = latin1(valores)
// December 2026 published: the empty row filled the way IMPO fills the others.
function withDecember(html: string, value: string) {
  const at = html.indexOf('<!-- TABLA DEL AÑO 2026 -->'), i = html.indexOf('Diciembre </td>', at)
  const start = html.lastIndexOf('<td', i), end = html.indexOf('</TR>', i)
  const row = ` <td class="centrado"> Diciembre </td>\n <td class="centrado"> $ ${value}  </td>\n <td class="centrado"> $    </td>\n <td class="centrado"> 1,0490  </td>\n <td class="centrado"> <a \nhref="http://www.impo.com.uy/bases/decretos/320-2026" >320/026</a>  </td>\n <td class="centrado">    </td>\n`
  return html.slice(0, start) + row + html.slice(end)
}
const d299 = await fxJson('impo/decreto-299-2026.json')
const urDecree = (title: string, written: string) => asImpo({
  ...d299, nroNorma: '320', nombreNorma: title, fechaPromulgacion: '22/12/2026',
  articulos: d299.articulos.map((a: any) => ({ ...a, textoArticulo: a.textoArticulo.replaceAll('octubre de 2026', 'noviembre de 2026').replace('$ 1.948,97 (pesos uruguayos mil novecientos cuarenta y ocho con 97/100)', `$ ${written} (pesos uruguayos mil novecientos cincuenta y uno con 01/100)`) })),
})
const page = (html: string, type = 'text/html; charset=iso-8859-1'): Reply => ({ type, body: Buffer.from(html, 'latin1') })
const december = (decree: Reply, table = withDecember(valoresText, '1.951,01')): Route => p => p === VALORES ? page(table) : p === D320 ? decree : undefined
const NOV = urDecree('FIJACION DE UR, URA, IPC, CRA. NOVIEMBRE 2026', '1.951,01')

test('UR, real page today: December is still empty, nothing changes', async t => {
  const dir = await workspace(t), r = await run(dir, p => p === VALORES ? { type: 'text/html; charset=iso-8859-1', body: valores } : undefined, 'harness/ur.ts')
  assert.equal(r.code, 0, r.err)
  assert.match(r.err, /nothing after 2026-11/)
  assert.equal((await changes(dir)).size, 0)
})

test('UR, December published: index, norm, fixture and manifest, valid; a rerun adds nothing', async t => {
  const dir = await workspace(t), r = await run(dir, december(NOV), 'harness/ur.ts')
  assert.equal(r.code, 0, r.err)
  assert.equal(r.out.split('\n')[0], 'UR de 2026-12 (harness)')
  const c = await changes(dir)
  assert.deepEqual([...c.keys()].sort(), ['data/indices.yaml', 'data/norms.yaml', 'harness/fixtures/impo/decreto-320-2026.json', 'harness/fixtures/manifest.tsv'])
  assert.match(c.get('data/indices.yaml')!, /- series: UR\n  effective_month: 2026-12\n  reference_month: 2026-11\n  value: 1951.01\n  norm: decree-320-2026\n$/)
  assert.match(c.get('harness/fixtures/manifest.tsv')!, /impo\/decreto-320-2026\.json\thttps:\/\/www\.impo\.com\.uy\/bases\/decretos\/320-2026\?json=true\t/)
  const data = await validate(dir)
  assert.ok(data.norms.some(n => n.id === 'decree-320-2026'))
  const again = await run(dir, december(NOV), 'harness/ur.ts')
  assert.equal(again.code, 0, again.err)
  assert.match(again.err, /nothing after 2026-12/)
  assert.equal((await changes(dir)).size, 4)
})

test('UR, real case variants that must still work: gzip, no thousands separator, two 503 before the page', async t => {
  for (const [name, route] of [
    ['gzip', (p: string) => p === VALORES ? { ...page(withDecember(valoresText, '1.951,01')), gzip: true } : p === D320 ? { ...NOV, gzip: true } : undefined],
    ['1951,01', december(NOV, withDecember(valoresText, '1951,01'))],
    ['503, 503, 200', (p: string, n: number) => p === VALORES && n < 3 ? { status: 503, body: 'busy' } : december(NOV)(p, n)],
  ] as [string, Route][]) {
    const dir = await workspace(t), r = await run(dir, route, 'harness/ur.ts')
    assert.equal(r.code, 0, `${name}: ${r.err}`)
    assert.match((await changes(dir)).get('data/indices.yaml')!, /effective_month: 2026-12\n  reference_month: 2026-11\n  value: 1951.01/, name)
  }
})

test('UR, a value out of the variation band is written but flagged, and the job fails', async t => {
  const dir = await workspace(t), r = await run(dir, december(urDecree('FIJACION DE UR, URA, IPC, CRA. NOVIEMBRE 2026', '2.500,00'), withDecember(valoresText, '2.500,00')), 'harness/ur.ts')
  assert.equal(r.code, 1, r.err)
  assert.match(r.out, /\| 2026-12 \| 2500\.00 \| 28,27 % \|/)
  assert.match(r.out, /\*\*Revisar: fuera de lo esperado\*\*\n- 2026-12: 28,27 % respecto de 2026-11/)
  assert.match((await changes(dir)).get('data/indices.yaml')!, /value: 2500\.00/)
  await validate(dir)
})

test('UR, failures that must stop it with nothing written', async t => {
  const cells = valoresText.replace(/(<td class="centrado">[^<]*<\/td>\s*){4}/g, m => m + ' <td class="centrado"> nueva </td>\n')
  for (const [name, route, why] of [
    ['decree not published (login page, 200)', december(LOGIN), /not a UR decree/],
    ['decree sent as text/plain', december({ ...NOV, type: 'text/plain' }), /not a UR decree/],
    ['decree names the wrong month', december(urDecree('FIJACION DE UR, URA, IPC, CRA. OCTUBRE 2026', '1.951,01')), /reference month 2026-10/],
    ['decree text has another value', december(urDecree('FIJACION DE UR, URA, IPC, CRA. NOVIEMBRE 2026', '1.951,02')), /doesn't contain \$ 1\.951,01/],
    ['page redesigned (no table markers)', december(NOV, withDecember(valoresText, '1.951,01').replaceAll('TABLA DEL AÑO', 'TABLA')), /the page changed/],
    ['page declared UTF-8 but sent in latin-1', (p: string) => p === VALORES ? page(withDecember(valoresText, '1.951,01'), 'text/html; charset=UTF-8') : undefined, /the page changed/],
    ['a column added to the table', december(NOV, withDecember(cells, '1.951,01')), /the page changed/],
    ['page gone (404)', () => undefined, /HTTP 404/],
    ['IMPO down (always 503)', () => ({ status: 503, body: 'down' }), /HTTP 503/],
  ] as [string, Route, RegExp][]) {
    const dir = await workspace(t), r = await run(dir, route, 'harness/ur.ts')
    assert.notEqual(r.code, 0, name)
    assert.match(r.err, why, name)
    assert.equal((await changes(dir)).size, 0, name)
  }
})

// --- Decrees: January 2027 --------------------------------------------------------------------------------------

const D = (n: number) => `/www.impo.com.uy/bases/decretos/${n}-2027?json=true`
const other = (n: number) => asImpo({ nroNorma: String(n), nombreNorma: `CONSEJOS DE SALARIOS. GRUPO N° ${n}`, fechaPromulgacion: '05/01/2027', articulos: [] })
const d157 = await fxJson('impo/decreto-157-2026.json'), d3 = await fxJson('impo/decreto-3-2026.json'), d11 = await fxJson('impo/decreto-11-2026.json')
const swapText = (j: any, f: (t: string) => string) => ({ ...j, articulos: j.articulos.map((a: any) => ({ ...a, textoArticulo: f(a.textoArticulo) })) })

const legal2027 = (amount = 2812, words = toWords(2812), title = 'ACTUALIZACION DEL TIMBRE REGISTRO DE TESTAMENTOS Y LEGALIZACIONES. ENERO - JUNIO 2027') => ({
  ...swapText(d157, t => t.replace('$ 2.757 (pesos uruguayos dos mil setecientos cincuenta y siete) para el período comprendido entre el 1° de julio y el 31 de diciembre de 2026',
    `$ ${thousands(amount)} (pesos uruguayos ${words}) para el período comprendido entre el 1° de enero y el 30 de junio de 2027`)),
  nroNorma: '4', nombreNorma: title, fechaPromulgacion: '08/01/2027',
  vistos: d157.vistos.replace('2,858% (dos con ochocientos cincuenta y ocho por ciento)', '2,00% (dos por ciento)'),
})
// Every value of the 2026 scale grown by 3 %, rounded to the peso, with the words to match.
const grow = (n: number) => Math.round(n * 1.03)
const courtTax2027 = (edit: (t: string) => string = t => t) => ({
  ...swapText(d3, t => edit(t
    .replace(/<pre>(\d[\d.:]*)( hasta)?<\/pre>/g, (_, n, h = '') => `<pre>${figures(grow(Number(n.replace(/[.:]/g, ''))))}${h}</pre>`)
    .replace(/\$ ([\d.:]+) \(pesos uruguayos ([^)]+)\)/g, (_, n) => { const v = grow(Number(n.replace(/[.:]/g, ''))); return `$ ${figures(v)} (pesos uruguayos ${toWords(v)})` })
    .replace('1° de enero de 2026', '1° de enero de 2027'))),
  nroNorma: '9', nombreNorma: 'ACTUALIZACION DE MONTOS DEL IMPUESTO JUDICIAL. 1° DE ENERO DE 2027', fechaPromulgacion: '12/01/2027',
  vistos: d3.vistos.replace('1° de diciembre de 2024 y el 30 de noviembre de 2025, fue del 4,09% (cuatro con cero nueve por ciento)', '1° de diciembre de 2025 y el 30 de noviembre de 2026, fue del 3,00% (tres por ciento)'),
})
const bpc2027 = (value = 7138) => ({
  ...swapText(d11, t => t.replace('a partir del 1° de enero de 2026, en $ 6.864 (pesos uruguayos seis mil ochocientos sesenta y cuatro)', `a partir del 1° de enero de 2027, en $ ${thousands(value)} (pesos uruguayos ${toWords(value)})`)),
  nroNorma: '12', nombreNorma: 'FIJACION DEL VALOR DE LA BASE DE PRESTACIONES Y CONTRIBUCIONES (BPC). ENERO 2027', fechaPromulgacion: '20/01/2027',
})
// Decrees 1 to `last` exist; the three we track sit at 4, 9 and 12; the rest of IMPO answers with its login page.
const january = (docs: Record<number, any> = { 4: legal2027(), 9: courtTax2027(), 12: bpc2027() }, last = 25): Route => p => {
  const n = Number(/decretos\/(\d+)-2027/.exec(p)?.[1])
  if (!n) return undefined
  if (n > last) return LOGIN
  return docs[n] === null ? LOGIN : docs[n] ? asImpo(docs[n]) : other(n)
}
const rowsOf = (yaml: string, from: string) => (parse(yaml).periods ?? parse(yaml).amounts).find((p: any) => p.from === from)

test('decrees, January 2027: the seven values come in as sourced, valid; a rerun adds nothing', async t => {
  const dir = await workspace(t), r = await run(dir, january(), 'harness/decrees.ts', '2027')
  assert.equal(r.code, 0, r.err)
  assert.equal(r.out.split('\n')[0], 'Decretos 2027 (harness)')
  const c = await changes(dir)
  assert.deepEqual([...c.keys()].filter(k => k.startsWith('data/')).sort(), [
    'data/amounts/court-tax-eviction.yaml', 'data/amounts/court-tax-no-estimate-peace-court.yaml', 'data/amounts/court-tax-no-estimate.yaml',
    'data/amounts/wills-and-legalizations-stamp.yaml', 'data/brackets/court-tax-rent-demand.yaml', 'data/brackets/court-tax.yaml',
    'data/indices.yaml', 'data/norms.yaml'])
  const legal = rowsOf(c.get('data/amounts/wills-and-legalizations-stamp.yaml')!, '2027-01-01')
  assert.deepEqual([legal.to, legal.amount, legal.status, legal.source_norm], ['2027-06-30', 2812, 'sourced', 'decree-4-2027'])
  const scale = rowsOf(c.get('data/brackets/court-tax.yaml')!, '2027-01-01')
  const was = parse(await readFile('data/brackets/court-tax.yaml', 'utf8')).periods[0].rows
  assert.deepEqual(scale.rows, was.map((r: any) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === 'lower' && v === 0 ? 0 : grow(Number(v))]))))
  assert.equal(scale.status, 'sourced')
  assert.match(c.get('data/indices.yaml')!, /- series: BPC\n  effective_month: 2027-01\n  value: 7138\n  norm: decree-12-2027\n$/)
  assert.ok(!/\| proposed \|/.test(r.out), r.out)
  await validate(dir)
  const again = await run(dir, january(), 'harness/decrees.ts', '2027')
  assert.equal(again.code, 0, again.err)
  assert.match(again.err, /nothing new/)
})

test('decrees: a value that did not follow the IPC, or words that disagree, come in only as proposed', async t => {
  const peaceStays = courtTax2027(t => t.replace(/(Juzgados de Paz<\/pre>[\s\S]*?<pre>)\d+/, '$1130'))
  const dir = await workspace(t), r = await run(dir, january({ 4: legal2027(2812, 'dos mil ochocientos trece'), 9: peaceStays, 12: bpc2027() }), 'harness/decrees.ts', '2027')
  assert.equal(r.code, 0, r.err)
  const c = await changes(dir)
  assert.equal(rowsOf(c.get('data/amounts/court-tax-no-estimate-peace-court.yaml')!, '2027-01-01').status, 'proposed')
  assert.equal(rowsOf(c.get('data/amounts/court-tax-no-estimate.yaml')!, '2027-01-01').status, 'sourced')
  assert.equal(rowsOf(c.get('data/amounts/wills-and-legalizations-stamp.yaml')!, '2027-01-01').status, 'proposed')
  assert.match(r.out, /monto: 130 · 1.03 = 133.90, el decreto dice 130/)
  assert.match(r.out, /\$ 2812 no coincide con "dos mil ochocientos trece"/)
  await validate(dir)
})

test('decrees: real variants that must still be read (title with accent and singular, table without <pre>)', async t => {
  const dir = await workspace(t)
  const docs = { 4: legal2027(2812, toWords(2812), 'ACTUALIZACIÓN DEL TIMBRE REGISTRO DE TESTAMENTO Y LEGALIZACIONES. ENERO - JUNIO 2027'), 9: courtTax2027(t => t.replace(/<\/?pre>/g, '')), 12: bpc2027() }
  const r = await run(dir, january(docs), 'harness/decrees.ts', '2027')
  assert.equal(r.code, 0, r.err)
  assert.equal((await changes(dir)).size, 12)
  assert.ok(!/\| proposed \|/.test(r.out) && (r.out.match(/\| sourced \|/g) ?? []).length === 7, r.out)
  await validate(dir)
})

test('decrees: a decree that changed shape fails the run loudly, the others are still written', async t => {
  const dir = await workspace(t)
  const r = await run(dir, january({ 4: legal2027(), 9: courtTax2027(t => t.replace('Intimación de desalojo', 'Desalojo')), 12: bpc2027(6800) }), 'harness/decrees.ts', '2027')
  assert.equal(r.code, 1)
  assert.match(r.out, /\*\*No se cargaron\*\*/)
  assert.match(r.out, /9\/027.*the table changed shape/)
  assert.match(r.out, /12\/027.*no es mayor que la anterior \(6864\)/)
  const c = await changes(dir)
  assert.ok(c.has('data/amounts/wills-and-legalizations-stamp.yaml'))
  assert.ok(!c.has('data/brackets/court-tax.yaml') && !c.get('data/indices.yaml'))
  await validate(dir)
})

test('decrees: one published late is found on a later run, without loading the others twice', async t => {
  const dir = await workspace(t)
  const first = await run(dir, january({ 4: null, 9: courtTax2027(), 12: bpc2027() }), 'harness/decrees.ts', '2027')
  assert.equal(first.code, 0, first.err)
  assert.ok(!(await changes(dir)).has('data/amounts/wills-and-legalizations-stamp.yaml'))
  const second = await run(dir, january(undefined, 45), 'harness/decrees.ts', '2027')
  assert.equal(second.code, 0, second.err)
  assert.match(second.out, /wills-and-legalizations-stamp/)
  assert.ok(!/court-tax/.test(second.out), second.out)
  await validate(dir)
})

test('decrees: IMPO down stops the run with nothing written', async t => {
  const dir = await workspace(t), r = await run(dir, () => ({ status: 503, body: 'down' }), 'harness/decrees.ts', '2027')
  assert.notEqual(r.code, 0)
  assert.match(r.err, /HTTP 503/)
  assert.equal((await changes(dir)).size, 0)
})

// --- One document as a fixture ----------------------------------------------------------------------------------

test('fixture: a real article is saved with its manifest line; a login page or a fake PDF is refused', async t => {
  const art = '/www.impo.com.uy/bases/leyes/16134-1990/1?json=true', pdf = '/www.poderjudicial.gub.uy/sites/default/files/2027-01/1-2027.pdf'
  const ok = await workspace(t), r = await run(ok, p => p === art ? asImpo({ nombreNorma: 'LEY 16134', textoArticulo: 'El Poder Ejecutivo actualizará anualmente' }) : undefined,
    'harness/fixture.ts', 'https://www.impo.com.uy/bases/leyes/16134-1990/1')
  assert.equal(r.code, 0, r.err)
  assert.match(r.out, /url: https:\/\/www\.impo\.com\.uy\/bases\/leyes\/16134-1990\/1\?json=true\n  sha256: [0-9a-f]{64}/)
  assert.deepEqual([...(await changes(ok)).keys()].sort(), ['harness/fixtures/impo/ley-16134-1990-art1.json', 'harness/fixtures/manifest.tsv'])
  for (const [url, route, why] of [
    ['https://www.impo.com.uy/bases/leyes/16134-1990/1', () => LOGIN, /no access/],
    ['https://www.poderjudicial.gub.uy/sites/default/files/2027-01/1-2027.pdf', (p: string) => p === pdf ? { type: 'text/html', body: '<html>Página no encontrada</html>' } : undefined, /not a PDF/],
  ] as [string, Route, RegExp][]) {
    const dir = await workspace(t), bad = await run(dir, route, 'harness/fixture.ts', url)
    assert.notEqual(bad.code, 0, url)
    assert.match(bad.err, why)
    assert.equal((await changes(dir)).size, 0)
  }
})

// --- Norms ------------------------------------------------------------------------------------------------------

const NORMS = `- id: law-17738
  kind: law
  url: https://www.impo.com.uy/bases/leyes/17738-2004
  articles:
    - article: "71"
      url: https://www.impo.com.uy/bases/leyes/17738-2004/71
      excerpt: "(Recursos).- Los recursos indirectos de la Caja estarán conformados por lo que ésta reciba en función de lo dispuesto en los literales siguientes"
- id: law-15809
  kind: law
  url: https://www.impo.com.uy/bases/leyes/15809-1986
  articles:
    - article: "437"
      url: https://www.impo.com.uy/bases/leyes/15809-1986/437
      excerpt: "Este artículo dio nueva redacción a: Decreto Ley Nº 15.167 de 06/08/1981 artículo 83"
- id: law-20000
  kind: law
  url: https://www.impo.com.uy/bases/leyes/20000-2027/1
`
const W17738 = '/www.impo.com.uy/bases/leyes/17738-2004?json=true', W15809 = '/www.impo.com.uy/bases/leyes/15809-1986?json=true'
const A71 = '/www.impo.com.uy/bases/leyes/17738-2004/71?json=true', A437 = '/www.impo.com.uy/bases/leyes/15809-1986/437?json=true', N20000 = '/www.impo.com.uy/bases/leyes/20000-2027/1?json=true'
const realImpo = async (p: string): Promise<Reply> => ({ type: 'application/json; charset=ISO-8859-1', body: await fx(`impo/${p}.json`) })
const a71 = await realImpo('ley-17738-2004-art71'), whole17738 = await realImpo('ley-17738-2004'), a437 = await realImpo('ley-15809-1986-art437'), whole15809 = await realImpo('ley-15809-1986')
const a71Json = await fxJson('impo/ley-17738-2004-art71.json')
const newLaw = asImpo({ nombreNorma: 'LEY 20000', textoArticulo: 'Texto nuevo.', notasArticulo: '' })
const normsRoute = (over: Record<string, Reply> = {}): Route => p => ({ [A71]: a71, [A437]: a437, [N20000]: newLaw, [W17738]: whole17738, [W15809]: whole15809, ...over })[p]
// The baseline is pinned to these fixtures, so new ones the harness adds to the repo don't change the results.
const NORMS_BASE = ['impo/ley-17738-2004.json', 'impo/ley-17738-2004-art71.json', 'impo/ley-15809-1986-art437.json']
const normsWorkspace = async (t: TestContext) => {
  const dir = await workspace(t), tsv = join(dir, 'harness/fixtures/manifest.tsv')
  await writeFile(join(dir, 'data/norms.yaml'), NORMS)
  await writeFile(tsv, (await readFile(tsv, 'utf8')).split('\n').filter(l => NORMS_BASE.includes(l.split('\t')[0])).join('\n') + '\n')
  return { dir, start: await changes(dir) }
}
const since = async (dir: string, start: Map<string, string>) => {
  const now = await changes(dir)
  return [...now.keys()].filter(k => now.get(k) !== start.get(k)).sort()
}

test('norms: unchanged articles are left alone, a new one is saved as a fixture, a rerun adds nothing', async t => {
  const { dir, start } = await normsWorkspace(t), r = await run(dir, normsRoute(), 'harness/norms.ts')
  assert.equal(r.code, 0, r.err)
  assert.equal(r.out.split('\n')[0], 'Normas: 0 cambios en IMPO, 2 fixtures nuevas')
  assert.deepEqual(await since(dir, start), ['harness/fixtures/impo/ley-20000-2027-art1.json', 'harness/fixtures/manifest.tsv'])
  assert.match(await readFile(join(dir, 'harness/fixtures/manifest.tsv'), 'utf8'), /^impo\/ley-15809-1986\.json\t/m)
  const again = await run(dir, normsRoute(), 'harness/norms.ts')
  assert.equal(again.code, 0, again.err)
  assert.match(again.err, /nothing new \(5 checked\)/)
  assert.equal(again.out, '')
})

test('norms: a new note is a change, highlighted, and only its fixture is rewritten; the same values with other bytes are not', async t => {
  const { dir } = await normsWorkspace(t)
  await run(dir, normsRoute(), 'harness/norms.ts')
  const before = await changes(dir)
  const note = a71Json.notasArticulo + '\r\nInciso A) <b>derogado por:</b> Ley Nº 20.000 de 01/01/2027 artículo 1.\r\n'
  const r = await run(dir, normsRoute({ [A71]: asImpo({ ...a71Json, notasArticulo: note }), [A437]: { ...a437, body: Buffer.concat([Buffer.from(' '), a437.body as Buffer]) } }), 'harness/norms.ts')
  assert.equal(r.code, 0, r.err)
  assert.equal(r.out.split('\n')[0], 'Normas: 1 cambios en IMPO, 0 fixtures nuevas')
  assert.match(r.out, /\*\*Resaltado\*\* .*17738-2004\/71/)
  assert.match(r.out, /Nota nueva: .*derogado por: Ley Nº 20\.000/)
  const after = await changes(dir)
  const differ = [...after.keys()].filter(k => after.get(k) !== before.get(k))
  assert.deepEqual(differ.sort(), ['harness/fixtures/impo/ley-17738-2004-art71.json', 'harness/fixtures/manifest.tsv'])
})

test('norms: an excerpt that disappeared fails the job after the changes are written', async t => {
  const { dir, start } = await normsWorkspace(t)
  const r = await run(dir, normsRoute({ [A71]: asImpo({ ...a71Json, textoArticulo: 'Artículo sustituido por completo.' }) }), 'harness/norms.ts')
  assert.equal(r.code, 1)
  assert.match(r.out, /## Extractos que ya no aparecen\n\n- `law-17738` art\. 71/)
  assert.ok((await since(dir, start)).includes('harness/fixtures/impo/ley-17738-2004-art71.json'))
})

test('norms: IMPO login pages are listed; more than half of them stops the run with nothing written', async t => {
  const some = (await normsWorkspace(t)).dir, s = await run(some, normsRoute({ [N20000]: LOGIN }), 'harness/norms.ts')
  assert.equal(s.code, 0, s.err)
  assert.match(s.out, /## Sin acceso\n\n- \[.*20000-2027\/1\]/)
  const { dir: all, start } = await normsWorkspace(t), a = await run(all, () => LOGIN, 'harness/norms.ts')
  assert.equal(a.code, 1)
  assert.match(a.err, /without access/)
  assert.deepEqual(await since(all, start), [])
})
