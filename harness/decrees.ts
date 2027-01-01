// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// Decree adapter: walks IMPO's decrees of the year and loads the ones that set a value we track (legalizations stamp,
// court tax, BPC). Each value is checked against its words, its validity and the IPC of its RESULTANDO: `sourced` if
// every check passes, `proposed` if one fails (D-022). It never publishes: CI opens a PR.

import { readFile, writeFile } from 'node:fs/promises'
import { parse } from 'yaml'
import { plain } from '../db/evidence.ts'
import { get, impoJson, saveFixtures, type Doc } from './lib.ts'

const BASE = 'https://www.impo.com.uy/bases/decretos'

const WORDS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21,
  veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28,
  veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100,
  ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700,
  ochocientos: 800, novecientos: 900,
}

// "dos millones trescientos doce mil setecientos sesenta y nueve" → 2312769; NaN on a word it doesn't know.
export function fromWords(s: string) {
  let total = 0, cur = 0
  for (const w of s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/)) {
    if (!w || w === 'y' || w === 'pesos' || w === 'uruguayos') continue
    if (/^millon(es)?$/.test(w)) { total += (cur || 1) * 1e6; cur = 0 }
    else if (w === 'mil') { total += (cur || 1) * 1000; cur = 0 }
    else if (w in WORDS) cur += WORDS[w]
    else return NaN
  }
  return total + cur
}

// "2.757" → 2757, "1:161.396" → 1161396 (IMPO writes millions with a colon).
export const money = (s: string) => Number(s.replace(/[.:]/g, '').replace(',', '.'))

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre']
export const iso = (y: string | number, month: string, d: string | number) =>
  `${y}-${String(MONTHS.indexOf(month.toLowerCase()) + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export const dayBefore = (d: string) => new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10)
const flat = (s: string) => plain(s).replace(/\s+/g, ' ').trim()

export type Decree = { n: number; year: number; doc: Doc; json: any }
export type Change = { file: string; yaml: string; levy: string; from: string; to?: string; value: string; status: string; checks: string[] }
type Ctx = { read: (file: string) => any }

const norm = (d: Decree) => {
  const [dd, mm, yy] = String(d.json.fechaPromulgacion).split('/')
  return { id: `decree-${d.n}-${d.year}`, url: `${BASE}/${d.n}-${d.year}`, title: String(d.json.nombreNorma).trim(), date: `${yy}-${mm}-${dd}` }
}
const articles = (d: Decree) => (d.json.articulos ?? []).map((a: any) => flat(a.textoArticulo ?? ''))
export const ipc = (d: Decree) => {
  const m = /variaci[oó]n operada[^%]*? fue (?:de|del) ([\d,]+) ?%/i.exec(flat(String(d.json.vistos ?? '')))
  return m ? Number(m[1].replace(',', '.')) / 100 : undefined
}
export const words = (n: number, w: string, what: string) => fromWords(w) === n ? [] : [`${what}: $ ${n} no coincide con "${w}"`]
const evidence = (d: Decree, excerpt: string, extra: string[] = []) => [
  '    evidence:', `      url: ${d.doc.url}`, `      sha256: ${d.doc.sha}`, `      excerpt: ${JSON.stringify(excerpt)}`,
  `      captured_at: ${d.doc.fetchedAt}`, ...extra.map(e => `      ${e}`)].join('\n')
const head = (from: string, to: string, id: string, status: string) =>
  [`  - from: ${from}`, `    to: ${to}`].concat([`    source_norm: ${id}`, `    status: ${status}`])

// Each new value against the previous one grown by the IPC; IMPO rounds to the peso.
export function ipcCheck(rate: number | undefined, pairs: [old: number, now: number, what: string][]) {
  if (rate === undefined) return { ok: false, line: 'sin IPC en el RESULTANDO', fails: ['no se pudo recalcular: el decreto no trae el IPC'] }
  const fails = pairs.filter(([o, n]) => Math.abs(o * (1 + rate) - n) > 1).map(([o, n, w]) => `${w}: ${o} · ${1 + rate} = ${(o * (1 + rate)).toFixed(2)}, el decreto dice ${n}`)
  const pct = (rate * 100).toFixed(3).replace(/0+$/, '').replace('.', ',')
  return { ok: !fails.length, line: `IPC ${pct} %: ${pairs.length - fails.length} de ${pairs.length} coinciden`, fails }
}

// Legalizations stamp: one amount per semester (Ley 17.707, art. 21).
export function legalizations(d: Decree, ctx: Ctx): Change[] {
  const file = 'data/amounts/wills-and-legalizations-stamp.yaml', { id } = norm(d)
  const m = /el que será de \$ ([\d.]+) \(pesos uruguayos ([^)]+)\) para el período comprendido entre el 1[°º] de (enero|julio) y el (30|31) de (junio|diciembre) de (\d{4})/i
    .exec(articles(d).join(' '))
  if (!m) throw new Error(`${id}: no amount sentence in article 1`)
  const amount = money(m[1]), from = iso(m[6], m[3], 1), to = iso(m[6], m[5], m[4])
  const prev = (ctx.read(file).amounts as any[]).at(-1)
  const fails = words(amount, m[2], 'monto')
  if (!((m[3] === 'enero' && to.endsWith('06-30')) || (m[3] === 'julio' && to.endsWith('12-31')))) fails.push(`período raro: ${from} a ${to}`)
  if (String(prev.to) !== dayBefore(from)) fails.push(`no sigue al período anterior (termina ${prev.to})`)
  const rate = ipc(d), check = ipcCheck(rate, [[Number(prev.amount), amount, 'monto']])
  fails.push(...check.fails)
  const status = fails.length ? 'proposed' : 'sourced'
  const yaml = ['', ...head(from, to, id, status).toSpliced(2, 0, `    amount: ${amount}`), evidence(d, m[0], [`computed_check: ${JSON.stringify(check.line)}`])].join('\n')
  return [{ file, yaml: yaml + '\n', levy: 'wills-and-legalizations-stamp', from, to, value: String(amount), status, checks: fails }]
}

// Court tax: the Ley 16.134 scale (art. 87), the cases without an estimate, rent demands and evictions (art. 90).
// Annual, in force from January 1 (art. 95): the period comes from the decree's article 2.
export function courtTax(d: Decree, ctx: Ctx): Change[] {
  const { id } = norm(d), [a1 = '', a2 = ''] = articles(d)
  const y = /entrará en vigencia a partir del 1[°º] de enero de (\d{4})/i.exec(a2)?.[1]
  if (!y) throw new Error(`${id}: article 2 doesn't say "a partir del 1° de enero de AAAA"`)
  const from = `${y}-01-01`, to = `${y}-12-31`, rate = ipc(d)
  const cut = (a: string, b?: string) => { const i = a1.indexOf(a), j = b ? a1.indexOf(b, i) : a1.length; if (i < 0 || j < 0) throw new Error(`${id}: no "${a}" in the table`); return a1.slice(i, j).trim() }

  const art87 = cut('ARTÍCULO 87', 'Los asuntos no susceptibles'), N = '([\\d.:]+)'
  const scale: { lower: number; upper?: number; amount: number; step?: number; step_amount?: number }[] = []
  const first = new RegExp(`^ARTÍCULO 87 Hasta ${N} ${N}`).exec(art87)
  if (!first) throw new Error(`${id}: the scale doesn't start with "Hasta"`)
  scale.push({ lower: 0, upper: money(first[1]), amount: money(first[2]) })
  for (const r of art87.matchAll(new RegExp(`De más de ${N} a ${N} ${N}`, 'g'))) scale.push({ lower: money(r[1]), upper: money(r[2]), amount: money(r[3]) })
  const top = new RegExp(`Desde ${N} en adelante ${N} Aumento a razón de \\$ ${N} \\(pesos uruguayos ([^)]+)\\) cada \\$ ${N} \\(pesos uruguayos ([^)]+)\\)`).exec(art87)
  if (!top) throw new Error(`${id}: no top bracket with its step`)
  scale.push({ lower: money(top[1]), amount: money(top[2]), step: money(top[5]), step_amount: money(top[3]) })
  const scaleFails = [...words(money(top[3]), top[4], 'aumento'), ...words(money(top[5]), top[6], 'cada')]
  scale.forEach((r, i) => { if (i && (r.lower !== scale[i - 1].upper || r.amount < scale[i - 1].amount)) scaleFails.push(`tramo ${i + 1} no sigue al anterior`) })

  const ne = cut('Los asuntos no susceptibles', 'ARTÍCULO 90')
  const peace = /^(.*?Juzgados de Paz) ([\d.]+)/.exec(ne), letrados = /(Suprema Corte de Justicia, Tribunales de Apelaciones y Juzgados Letrados) ([\d.]+)/.exec(ne)
  const rentText = cut('Literal A)', 'Literal B)'), evict = /Literal B\) Intimación de desalojo ([\d.]+)/.exec(a1)
  const rentRows = [...rentText.matchAll(new RegExp(`(?:Alquiler de hasta|De más de) ${N}(?: hasta ${N})? ${N}`, 'g'))]
  if (!peace || !letrados || !evict || rentRows.length < 2) throw new Error(`${id}: the table changed shape`)
  const rent = rentRows.map((r, i) => r[2] ? { lower: i ? money(r[1]) : 0, upper: money(r[2]), amount: money(r[3]) }
    : i ? { lower: money(r[1]), amount: money(r[3]) } : { lower: 0, upper: money(r[1]), amount: money(r[3]) })

  const brackets = (levy: string, rows: typeof scale, excerpt: string, fails: string[]): Change => {
    const file = `data/brackets/${levy}.yaml`, prev = (ctx.read(file).periods as any[]).at(-1)
    const all = [...fails]
    if (prev.rows.length !== rows.length) all.push(`cambió la cantidad de tramos (${prev.rows.length} → ${rows.length})`)
    if (String(prev.to) !== dayBefore(from)) all.push(`no sigue al período anterior (termina ${prev.to})`)
    const pairs: [number, number, string][] = []
    rows.forEach((r, i) => {
      const p = prev.rows[i]
      if (!p) return
      for (const k of ['upper', 'amount', 'step', 'step_amount'] as const) if (r[k] !== undefined && p[k] !== undefined) pairs.push([Number(p[k]), r[k]!, `tramo ${i + 1} ${k}`])
    })
    const check = ipcCheck(rate, pairs)
    all.push(...check.fails)
    const status = all.length ? 'proposed' : 'sourced'
    const yaml = ['', ...head(from, to, id, status), evidence(d, excerpt, [`computed_check: ${JSON.stringify(check.line)}`]), '    rows:',
      ...rows.map(r => `      - { ${Object.entries(r).map(([k, v]) => `${k}: ${v}`).join(', ')} }`)].join('\n')
    return { file, yaml: yaml + '\n', levy, from, to, value: `${rows.length} tramos`, status, checks: all }
  }
  const single = (levy: string, amount: number, excerpt: string): Change => {
    const file = `data/amounts/${levy}.yaml`, prev = (ctx.read(file).amounts as any[]).at(-1)
    const fails = String(prev.to) !== dayBefore(from) ? [`no sigue al período anterior (termina ${prev.to})`] : []
    const check = ipcCheck(rate, [[Number(prev.amount), amount, 'monto']])
    fails.push(...check.fails)
    const status = fails.length ? 'proposed' : 'sourced'
    const yaml = ['', ...head(from, to, id, status).toSpliced(2, 0, `    amount: ${amount}`), evidence(d, excerpt, [`computed_check: ${JSON.stringify(check.line)}`])].join('\n')
    return { file, yaml: yaml + '\n', levy, from, to, value: String(amount), status, checks: fails }
  }
  return [
    brackets('court-tax', scale, art87.slice(0, art87.indexOf('o fracción excedente') + 'o fracción excedente'.length), scaleFails),
    single('court-tax-no-estimate-peace-court', money(peace[2]), peace[0]),
    single('court-tax-no-estimate', money(letrados[2]), letrados[0]),
    brackets('court-tax-rent-demand', rent, rentText, []),
    single('court-tax-eviction', money(evict[1]), evict[0]),
  ]
}

// BPC: one value a year from January 1 (Ley 17.856). Indices carry no status, so a failed check is not loaded.
export function bpc(d: Decree, ctx: Ctx): Change[] {
  const { id } = norm(d)
  const m = /a partir del 1[°º] de enero de (\d{4}), en \$ ([\d.]+) \(pesos uruguayos ([^)]+)\)/i.exec(articles(d).join(' '))
  if (!m) throw new Error(`${id}: no "a partir del 1° de enero de AAAA, en $ …" in article 1`)
  const value = money(m[2]), month = `${m[1]}-01`
  const prev = (ctx.read('data/indices.yaml') as any[]).filter(i => i.series === 'BPC').at(-1)
  const fails = words(value, m[3], 'BPC')
  if (String(prev.effective_month) !== `${Number(m[1]) - 1}-01`) fails.push(`la BPC anterior es de ${prev.effective_month}`)
  if (!(value > Number(prev.value))) fails.push(`no es mayor que la anterior (${prev.value})`)
  if (fails.length) throw new Error(`${id}: ${fails.join('; ')}`)
  return [{ file: 'data/indices.yaml', yaml: `\n- series: BPC\n  effective_month: ${month}\n  value: ${value}\n  norm: ${id}\n`, levy: 'BPC', from: `${month}-01`, value: String(value), status: 'sourced', checks: [] }]
}

export const EXTRACTORS: [RegExp, (d: Decree, ctx: Ctx) => Change[]][] = [
  [/TIMBRE REGISTRO DE TESTAMENTOS?\b/i, legalizations],
  [/IMPUESTO JUDICIAL/i, courtTax],
  [/BASE DE PRESTACIONES Y CONTRIBUCIONES/i, bpc],
]

// IMPO publishes out of order and answers a missing decree with its login page. From the highest number already known,
// step ahead by 10 until three misses in a row, then read a window around that point: 40 back, 15 ahead.
export async function walk(base: number, known: Set<number>, fetch: (n: number) => Promise<Decree | null>) {
  let frontier = base
  for (let n = base + 10, misses = 0; misses < 3; n += 10) (await fetch(n)) ? (frontier = n, misses = 0) : misses++
  const found: Decree[] = []
  for (let n = Math.max(1, frontier - 40); n <= frontier + 15; n++) {
    if (known.has(n)) continue
    const d = await fetch(n)
    if (d && EXTRACTORS.some(([re]) => re.test(String(d.json.nombreNorma)))) found.push(d)
  }
  return found
}

if (import.meta.main) {
  const year = Number(process.argv[2] ?? new Date().toLocaleString('en-CA', { timeZone: 'America/Montevideo' }).slice(0, 4))
  const normsText = await readFile('data/norms.yaml', 'utf8')
  const norms = new Set((parse(normsText, { schema: 'failsafe' }) as any[]).map(n => n.id as string))
  const known = new Set([...norms].map(i => new RegExp(`^decree-(\\d+)-${year}$`).exec(i)?.[1]).filter(Boolean).map(Number))
  const files = new Map<string, string>(), read = async (f: string) => files.get(f) ?? (files.set(f, await readFile(f, 'utf8')), files.get(f)!)
  const cache = new Map<number, Decree | null>()
  const fetchDecree = async (n: number) => {
    if (!cache.has(n)) {
      const doc = await get(`${BASE}/${n}-${year}?json=true`), json = impoJson(doc)
      cache.set(n, json ? { n, year, doc, json } : null)
    }
    return cache.get(n)!
  }
  const found = await walk(Math.max(0, ...known), known, fetchDecree)
  const changes: Change[] = [], errors: string[] = [], fixtures: [string, Doc][] = []
  let normYaml = ''
  for (const d of found) {
    const { id, url, title, date } = norm(d), [, extract] = EXTRACTORS.find(([re]) => re.test(title))!
    const parsed = new Map<string, any>()
    for (const f of ['data/indices.yaml', 'data/amounts/wills-and-legalizations-stamp.yaml', 'data/amounts/court-tax-eviction.yaml',
      'data/amounts/court-tax-no-estimate.yaml', 'data/amounts/court-tax-no-estimate-peace-court.yaml', 'data/brackets/court-tax.yaml',
      'data/brackets/court-tax-rent-demand.yaml']) parsed.set(f, parse(await read(f)))
    try {
      const out = extract(d, { read: f => parsed.get(f) }).filter(c => !files.get(c.file)!.includes(`norm: ${id}\n`))
      for (const c of out) files.set(c.file, files.get(c.file)! + c.yaml)
      changes.push(...out)
      fixtures.push([`impo/decreto-${d.n}-${d.year}.json`, d.doc])
      if (!norms.has(id)) normYaml += `\n- id: ${id}\n  kind: decree\n  number: "${d.n}"\n  year: ${d.year}\n  date: ${date}\n  title: ${JSON.stringify(title)}\n  url: ${url}\n`
    } catch (e) { errors.push(`- [${d.n}/${String(d.year).slice(1)}](${url}) "${title}": ${(e as Error).message}`) }
  }
  if (errors.length) console.error(`decrees ${year}: ${errors.length} matching decrees not loaded:\n${errors.join('\n')}`)
  if (!changes.length && !errors.length) {
    console.error(`decrees ${year}: nothing new (window up to ${Math.max(0, ...cache.keys())})`)
    process.exit(0)
  }
  // Everything is fetched and checked before anything is written; a rerun skips what is already in data/.
  for (const f of new Set(changes.map(c => c.file))) await writeFile(f, files.get(f)!)
  await saveFixtures(fixtures)
  if (normYaml) await writeFile('data/norms.yaml', normsText + normYaml)
  const sha = (c: Change) => found.find(d => c.yaml.includes(d.doc.sha))?.doc
  console.log([
    `Decretos ${year} (harness)`, '',
    `Decretos nuevos en [IMPO](${BASE}). La vigencia sale del decreto. \`proposed\` = algún chequeo no pasó (D-022).`, '',
    '| Gravamen | Desde | Hasta | Valor | Estado | Decreto | sha256 |', '|---|---|---|---|---|---|---|',
    ...changes.map(c => `| \`${c.levy}\` | ${c.from} | ${c.to ?? '—'} | ${c.value} | ${c.status} | ${sha(c)?.url.replace('?json=true', '') ?? ''} | \`${sha(c)?.sha.slice(0, 12)}…\` |`),
    ...changes.filter(c => c.checks.length).flatMap(c => ['', `**${c.levy}: chequeos que no pasaron**`, ...c.checks.map(x => `- ${x}`)]),
    ...(errors.length ? ['', '**No se cargaron**', ...errors] : []),
  ].join('\n'))
  // A decree we track that couldn't be read fails the job after the rest is written, so someone looks at it.
  if (errors.length) process.exitCode = 1
}
