// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// UR adapter: reads IMPO's UR table, finds months missing from data/indices.yaml, checks each decree
// and writes the new rows into data/ with the decree as a fixture. It never publishes: CI opens a PR.

import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { parse } from 'yaml'

export const VALORES = 'https://www.impo.com.uy/valores'
const UA = 'TimbresUY/0.1 (+https://github.com/leomenini/Timbres-uy)'
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre']

export type UrRow = { month: string; value: string; decree: { number: string; year: string } }

const text = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
const monthIndex = (name: string) => MONTHS.indexOf(name.toLowerCase().replace('septiembre', 'setiembre')) + 1
const pad = (n: number) => String(n).padStart(2, '0')
export const prevMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`
}

// Rows with a value, from the tables of the given years. Empty cells come as "$" alone.
export function parseValores(html: string, years: number[]): UrRow[] {
  const rows: UrRow[] = []
  for (const year of years) {
    const table = html.split(`<!-- TABLA DEL AÑO ${year} -->`)[1]?.split('</table>')[0]
    if (!table) continue
    for (const tr of table.split(/<tr>/i).slice(1)) {
      const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1])
      if (cells.length < 5) continue
      const m = monthIndex(text(cells[0])), value = text(cells[1]).replace(/^\$\s*/, '')
      const decree = /decretos\/(\d+)-(\d{4})/.exec(cells[4])
      if (!m || !value || !decree) continue
      rows.push({ month: `${year}-${pad(m)}`, value: value.replace(/\./g, '').replace(',', '.'), decree: { number: decree[1], year: decree[2] } })
    }
  }
  return rows.sort((a, b) => a.month.localeCompare(b.month))
}

// The decree's title names the reference month ("... OCTUBRE 2026"): it must be the month before the effective one.
export function referenceMonth(title: string) {
  const m = new RegExp(`(${MONTHS.join('|')}|septiembre) (\\d{4})`, 'i').exec(title)
  if (!m) throw new Error(`no reference month in "${title}"`)
  return `${m[2]}-${pad(monthIndex(m[1]))}`
}

// Checks a decree against its table row: a UR decree, its title's month the one before the month in force,
// and the table's value written in its text. Returns what data/ needs.
export function checkDecree(r: UrRow, doc: any) {
  const id = `decree-${r.decree.number}-${r.decree.year}`, url = `https://www.impo.com.uy/bases/decretos/${r.decree.number}-${r.decree.year}`
  const title = String(doc?.nombreNorma ?? '').trim()
  if (!/\bUR\b/.test(title)) throw new Error(`${id}: "${title}" is not a UR decree (IMPO may have returned its login page)`)
  if (!/^\d+\.\d{2}$/.test(r.value)) throw new Error(`${r.month}: unexpected UR value "${r.value}"`)
  const ref = referenceMonth(title)
  if (ref !== prevMonth(r.month)) throw new Error(`${id}: reference month ${ref} is not the month before ${r.month}`)
  const text = (doc.articulos ?? []).map((a: any) => a.textoArticulo ?? '').join(' ')
  const written = Number(r.value).toLocaleString('es-UY', { minimumFractionDigits: 2 })
  if (!text.includes(written)) throw new Error(`${id}: its text doesn't contain $ ${written}`)
  const [d, mo, y] = String(doc.fechaPromulgacion).split('/')
  return { id, url, title, ref, date: `${y}-${mo}-${d}` }
}

// The manifest keeps one line per fixture: a rerun replaces it instead of adding another.
export const upsertManifest = (tsv: string, line: string) => {
  const path = line.split('\t')[0], rows = tsv.split('\n').filter(l => l && l.split('\t')[0] !== path)
  return [...rows, line].join('\n') + '\n'
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
async function get(url: string) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}
const latin1 = (b: Buffer) => new TextDecoder('latin1').decode(b)

if (import.meta.main) {
  const indices: any[] = parse(await readFile('data/indices.yaml', 'utf8'), { schema: 'failsafe' })
  const norms = new Set((parse(await readFile('data/norms.yaml', 'utf8'), { schema: 'failsafe' }) as any[]).map(n => n.id))
  const last = indices.filter(i => i.series === 'UR').map(i => i.effective_month as string).sort().at(-1)!
  const year = Number(last.slice(0, 4))
  const fresh = parseValores(latin1(await get(VALORES)), [year, year + 1]).filter(r => r.month > last)
  if (!fresh.length) {
    console.error(`UR: nothing after ${last}`)
    process.exit(0)
  }
  const report = ['| Mes de vigencia | UR | Decreto | sha256 |', '|---|---|---|---|']
  const fixtures: [string, Buffer][] = []
  let manifest = await readFile('harness/fixtures/manifest.tsv', 'utf8'), indexYaml = '', normYaml = ''
  for (const r of fresh) {
    await sleep(1000)
    const raw = await get(`https://www.impo.com.uy/bases/decretos/${r.decree.number}-${r.decree.year}?json=true`)
    const { id, url, title, ref, date } = checkDecree(r, JSON.parse(latin1(raw)))
    const sha = createHash('sha256').update(raw).digest('hex'), fixture = `impo/decreto-${r.decree.number}-${r.decree.year}.json`
    fixtures.push([`harness/fixtures/${fixture}`, raw])
    manifest = upsertManifest(manifest, `${fixture}\t${url}?json=true\t${new Date().toISOString().slice(0, 19)}Z\t${sha}\tapplication/json; charset=ISO-8859-1`)
    if (!norms.has(id)) normYaml += `\n- id: ${id}\n  kind: decree\n  number: "${r.decree.number}"\n  year: ${r.decree.year}\n  date: ${date}\n  title: ${JSON.stringify(title)}\n  url: ${url}\n`
    norms.add(id)
    indexYaml += `\n- series: UR\n  effective_month: ${r.month}\n  reference_month: ${ref}\n  value: ${r.value}\n  norm: ${id}\n`
    report.push(`| ${r.month} | ${r.value} | [${r.decree.number}/${r.decree.year.slice(1)}](${url}) | \`${sha.slice(0, 12)}…\` |`)
  }
  // Everything is fetched and checked before anything is written; a rerun replaces, never duplicates.
  for (const [p, raw] of fixtures) await writeFile(p, raw)
  await writeFile('harness/fixtures/manifest.tsv', manifest)
  await writeFile('data/norms.yaml', (await readFile('data/norms.yaml', 'utf8')) + normYaml)
  await writeFile('data/indices.yaml', (await readFile('data/indices.yaml', 'utf8')) + indexYaml)
  console.log([`UR nueva desde [IMPO](${VALORES}), mes de vigencia (no el "correspondiente").`, '', ...report].join('\n'))
}
