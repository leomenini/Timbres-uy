// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// Circulars adapter: looks in the Poder Judicial's listing for a "Tasa Judicial" circular newer than the last one
// loaded, reads the value and its four-month period from the PDF and checks figures against words. Like the loaded
// periods, the validity comes from the circular's text, not from the norm that sets the value (issue #21). It never
// publishes: CI opens a PR. Needs pdftotext (poppler-utils).

import { spawnSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { parse } from 'yaml'
import { plain } from '../db/evidence.ts'
import { dayBefore, iso, money, words } from './decrees.ts'
import { checkDoc } from './fixture.ts'
import { get, decode, saveFixtures } from './lib.ts'

const ORIGIN = 'https://www.poderjudicial.gub.uy'
const LIST = `${ORIGIN}/circulares?title=tasa+judicial`
const FILE = 'data/amounts/court-fee.yaml'
const MAX_PAGES = 10
const ENDS: Record<string, [string, number]> = { enero: ['abril', 30], mayo: ['agosto', 31], setiembre: ['diciembre', 31] }

export type Row = { n: number; year: number; title: string; path: string }
export type Parsed = { amount: number; from: string; to: string; date: string; cve?: string; excerpt: string }

const flat = (s: string) => s.replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()
const cell = (s: string) => flat(plain(s))

// The listing matches any word of the title, so rows are filtered later; a page without rows is a redesign.
export function listing(html: string): Row[] {
  const rows = [...html.matchAll(/<td class="views-field views-field-title"><a href="(\/circulares\/[^"]+)"[^>]*>\s*(\d+)\/(\d{4}) - ([^<]*)<\/a>/g)]
    .map(m => ({ n: Number(m[2]), year: Number(m[3]), title: cell(m[4]), path: m[1] }))
  if (!rows.length) throw new Error('the listing has no rows: the page changed')
  return rows
}

export const isTasa = (title: string) => /tasa judicial/i.test(title) && !/ventanilla|acordada/i.test(title)

export function nodePage(html: string, n: number, year: number) {
  const title = cell(/field--name-title[^>]*>([^<]*)</.exec(html)?.[1] ?? '')
  if (!new RegExp(`^0*${n}/${year}\\b`).test(title)) throw new Error(`the page is not circular ${n}/${year} (says "${title}")`)
  const pdf = /href="(\/sites\/default\/files\/[^"]+\.pdf)"/.exec(html.slice(html.indexOf('Adjuntos') + 1 || html.length))?.[1]
  if (!pdf) throw new Error(`circular ${n}/${year}: no PDF under "Adjuntos"`)
  const bajada = cell(/field--name-field-bajada[\s\S]*?field__item">([\s\S]*?)<\/div>/.exec(html)?.[1] ?? '')
  return { title, pdf, bajada }
}

export function pdfText(raw: Buffer) {
  const r = spawnSync('pdftotext', ['-', '-'], { input: raw, encoding: 'utf8', timeout: 30_000, maxBuffer: 1 << 24 })
  if (r.error || r.status !== 0) throw new Error(`pdftotext failed: ${r.error?.message ?? r.stderr}`)
  return r.stdout
}

export function parseCircular(text: string, n: number, year: number): Parsed {
  const t = flat(text), id = `${n}/${year}`
  if (!new RegExp(`CIRCULAR N[º°o.]*\\s*0*${n}/${year}`, 'i').test(t)) throw new Error(`the PDF is not circular ${id}`)
  if (!/^REF:.*TASA JUDICIAL/im.test(text)) throw new Error(`circular ${id}: REF is not "Tasa Judicial"`)
  const m = /el valor (?:de la|del timbre|del) "?Tasa Judicial"?[^$]*?(?:asciende a|se mantiene en) \$ ?([\d.]+) \(pesos urugua\w+ ([^)]+)\)/i.exec(t)
  if (!m) throw new Error(`circular ${id}: no amount sentence`)
  const amount = money(m[1]), fails = words(amount, m[2], 'monto')
  if (fails.length) throw new Error(`circular ${id}: ${fails[0]}`)
  const p = /cuatrimestre (enero|mayo|set?iembre) ?[-–—] ?(abril|agosto|diciembre)(?: del año (\d{4}|en curso))?/i.exec(m[0])
  if (!p) throw new Error(`circular ${id}: no four-month period in the amount sentence`)
  const start = p[1].toLowerCase().replace('septiembre', 'setiembre'), [end, last] = ENDS[start]
  if (p[2].toLowerCase() !== end) throw new Error(`circular ${id}: "${p[1]} - ${p[2]}" is not a four-month period`)
  const y = /^\d+$/.test(p[3] ?? '') ? Number(p[3]) : year
  const day = /Montevideo, (\d{1,2}) de ([a-záéíóú]+) de \d{4}/i.exec(t), stamp = /Validado por el PODER JUDICIAL (\d\d)\/(\d\d)\/(\d{4})/i.exec(t)
  const fromText = day && iso(year, day[2].replace(/^septiembre$/i, 'setiembre'), day[1])
  const date = fromText && !fromText.includes('-00-') ? fromText : stamp ? `${stamp[3]}-${stamp[2]}-${stamp[1]}` : ''
  if (!/^\d{4}-(0[1-9]|1[0-2])-\d\d$/.test(date)) throw new Error(`circular ${id}: no readable date`)
  return {
    amount, date, excerpt: m[0], cve: /CVE: ([0-9A-F]{20})\b/.exec(t)?.[1],
    from: iso(y, start, 1), to: iso(y, end, last),
  }
}

const yamlScalar = (s: string) => /^\d+$/.test(s) ? `"${s}"` : s

export function feeYaml(p: Parsed, id: string, status: string, url: string, sha: string, capturedAt: string) {
  return ['', `  - from: ${p.from}`, `    to: ${p.to}`, `    amount: ${p.amount}`, `    source_norm: ${id}`, `    status: ${status}`,
    '    evidence:', `      url: ${url}`, `      sha256: ${sha}`, `      excerpt: ${JSON.stringify(p.excerpt)}`, `      captured_at: ${capturedAt}`,
    ...(p.cve ? [`      validation_code: ${yamlScalar(p.cve)}`] : [])].join('\n') + '\n'
}

export function normYaml(p: Parsed, r: Row, id: string) {
  return ['', `- id: ${id}`, '  kind: circular', `  number: "${r.n}"`, `  year: ${r.year}`, `  date: ${p.date}`, `  title: ${JSON.stringify(r.title)}`,
    `  url: ${ORIGIN}${r.path}`, ...(p.cve ? [`  validation_code: ${yamlScalar(p.cve)}`] : [])].join('\n') + '\n'
}

// A four-month value moves a few percent at most; a drop or a jump is loaded as `proposed` (D-022).
export const band = (prev: number, now: number) => now >= prev && now <= prev * 1.1

// Rows newer than the last loaded circular, in page order, until that circular shows up: the proof that the page was read.
export async function newer(last: { n: number; year: number }, page: (i: number) => Promise<Row[]>) {
  const out: Row[] = []
  for (let i = 0; i < MAX_PAGES; i++) {
    const rows = await page(i), at = rows.findIndex(r => r.n === last.n && r.year === last.year)
    out.push(...rows.slice(0, at < 0 ? rows.length : at))
    if (at >= 0) return out
  }
  throw new Error(`circular ${last.n}/${last.year}, the last one loaded, is not in the first ${MAX_PAGES} pages of the listing`)
}

if (import.meta.main) {
  const normsText = await readFile('data/norms.yaml', 'utf8'), norms = parse(normsText, { schema: 'failsafe' }) as any[]
  const known = new Set(norms.map(n => n.id as string))
  const feeText = await readFile(FILE, 'utf8'), prev = (parse(feeText).amounts as any[]).at(-1)
  const lastNorm = norms.find(n => n.id === prev.source_norm)
  if (!lastNorm) throw new Error(`${prev.source_norm}, the last court-fee source, is not in data/norms.yaml`)
  const rows = await newer({ n: Number(lastNorm.number), year: Number(lastNorm.year) }, async i => listing(decode(await get(`${LIST}&page=${i}`))))
  const fresh = rows.filter(r => isTasa(r.title) && !known.has(`pj-circular-${r.n}-${r.year}`)).sort((a, b) => a.year - b.year || a.n - b.n)
  if (!fresh.length) {
    console.error(`circulars: nothing new (${lastNorm.number}/${lastNorm.year} is the last one and is listed)`)
    process.exit(0)
  }

  let to = String(prev.to), before = Number(prev.amount), fee = feeText, normsOut = normsText
  const fixtures: Parameters<typeof saveFixtures>[0] = [], blocks: string[] = [], titles: string[] = []
  for (const r of fresh) {
    const id = `pj-circular-${r.n}-${r.year}`, url = `${ORIGIN}${r.path}`
    const node = nodePage(decode(await get(url)), r.n, r.year)
    const pdf = await get(`${ORIGIN}${node.pdf}`), path = `poder-judicial/${r.n}-${r.year}.pdf`
    checkDoc(pdf, path)
    const p = parseCircular(pdfText(pdf.raw), r.n, r.year), checks: string[] = []
    const said = [...node.bajada.matchAll(/\$ ?([\d.]+)/g)].map(m => money(m[1]))
    if (said.some(a => a !== p.amount)) throw new Error(`${id}: la bajada dice ${said.join(', ')} y el PDF $ ${p.amount}`)
    if (p.from !== new Date(Date.parse(to) + 864e5).toISOString().slice(0, 10)) checks.push(`el período no sigue al anterior (termina ${to})`)
    if (!band(before, p.amount)) checks.push(`$ ${p.amount} sale de la banda entre $ ${before} y $ ${Math.round(before * 1.1)}`)
    const status = checks.length ? 'proposed' : 'sourced', pct = ((p.amount / before - 1) * 100).toFixed(1).replace('.', ',')
    fee += feeYaml(p, id, status, pdf.url, pdf.sha, pdf.fetchedAt)
    normsOut += normYaml(p, r, id)
    fixtures.push([path, pdf])
    titles.push(`Tasa judicial ${p.from} a ${p.to}: $ ${p.amount} (circular ${r.n}/${r.year})`)
    blocks.push([
      `### Circular ${r.n}/${r.year}`, '',
      '| | Antes | Después |', '|---|---|---|',
      `| Período | ${prev.from} a ${to} | ${p.from} a ${p.to} |`, `| Monto | $ ${before} | $ ${p.amount} (${pct} %) |`,
      `| Norma | \`${prev.source_norm}\` | \`${id}\` |`, `| Estado | ${prev.status} | ${status} |`, '',
      `- Circular: ${url}`, `- PDF: ${pdf.url}`, `- sha256: \`${pdf.sha}\``,
      `- CVE: ${p.cve ? `\`${p.cve}\` (se verifica en https://validaciones.poderjudicial.gub.uy)` : 'el PDF no lo trae'}`,
      `- Extracto: "${p.excerpt}"`, `- Chequeos: monto en números y en letras, coinciden; período de cuatro meses; la bajada del nodo coincide con el PDF${checks.length ? '' : '; período contiguo; variación dentro de la banda'}.`,
      ...(checks.length ? ['', '**Chequeos que no pasaron**', ...checks.map(c => `- ${c}`)] : []), '',
    ].join('\n'))
    to = p.to; before = p.amount; prev.from = p.from; prev.source_norm = id; prev.status = status
  }
  await writeFile(FILE, fee)
  await saveFixtures(fixtures)
  await writeFile('data/norms.yaml', normsOut)
  console.log([
    titles.length === 1 ? titles[0] : `Tasa judicial: ${titles.length} circulares nuevas (harness)`, '',
    `Circulares nuevas del [Poder Judicial](${LIST}) sobre la tasa judicial (\`court-fee\`). \`proposed\` = algún chequeo no pasó (D-022).`, '',
    ...blocks,
    '**Limitación: la vigencia.** El período sale del texto de la circular, que solo comunica el valor. Según el brief (6.9) tiene que salir de la norma o resolución que lo fija, y ese documento no está identificado (issue #21). Igual que los períodos ya cargados, `source_norm` es la circular. Quien revise el PR confirma que el período coincide con el cuatrimestre que corresponde.',
  ].join('\n'))
}
