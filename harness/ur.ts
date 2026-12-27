// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// UR adapter: reads IMPO's UR table, finds months missing from data/indices.yaml, checks each decree
// and writes the new rows into data/ with the decree as a fixture. It never publishes: CI opens a PR.

import { readFile, writeFile } from 'node:fs/promises'
import { parse } from 'yaml'
import { decode, get, impoJson, saveFixtures, type Doc } from './lib.ts'

export const VALORES = 'https://www.impo.com.uy/valores'
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre']

export type UrRow = { month: string; value: string; decree: { number: string; year: string } }

const text = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
const monthIndex = (name: string) => MONTHS.indexOf(name.toLowerCase().replace('septiembre', 'setiembre')) + 1
const pad = (n: number) => String(n).padStart(2, '0')
export const prevMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`
}
export const nextMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`
}

// Monthly change in IMPO's table, 2005 to 2026: from -0,73 % (2021-07) to +6,30 % (2012-03). The band leaves room on both
// sides; outside it is a misread value or a decree that doesn't follow the last one.
export const BAND = { min: -0.02, max: 0.1 }
const pct = (x: number) => `${(x * 100).toFixed(2).replace('.', ',')} %`
export const change = (from: string, to: string) => Number(to) / Number(from) - 1

// Each new month must follow the one before, within the band. Returns what to flag in the PR.
export function variation(prev: { month: string; value: string }, rows: { month: string; value: string }[]) {
  const flags: string[] = []
  for (const r of rows) {
    if (r.month !== nextMonth(prev.month)) flags.push(`${r.month} no sigue a ${prev.month}: falta un mes`)
    const c = change(prev.value, r.value)
    if (c < BAND.min || c > BAND.max) flags.push(`${r.month}: ${pct(c)} respecto de ${prev.month} (${prev.value} → ${r.value}), fuera de la banda de ${pct(BAND.min)} a ${pct(BAND.max)}`)
    prev = r
  }
  return flags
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

if (import.meta.main) {
  const indices: any[] = parse(await readFile('data/indices.yaml', 'utf8'), { schema: 'failsafe' })
  const norms = new Set((parse(await readFile('data/norms.yaml', 'utf8'), { schema: 'failsafe' }) as any[]).map(n => n.id))
  const loaded = indices.filter(i => i.series === 'UR').sort((a, b) => a.effective_month.localeCompare(b.effective_month)).at(-1)
  const last: string = loaded.effective_month
  const year = Number(last.slice(0, 4))
  const rows = parseValores(decode(await get(VALORES)), [year, year + 1])
  // The month already loaded must still be in the table: if not, the page changed and "nothing new" would be a lie.
  if (!rows.some(r => r.month === last)) throw new Error(`UR: ${last} is loaded but not in ${VALORES}; the page changed`)
  const fresh = rows.filter(r => r.month > last)
  if (!fresh.length) {
    console.error(`UR: nothing after ${last}`)
    process.exit(0)
  }
  const flags = variation({ month: last, value: loaded.value }, fresh)
  const report = ['| Mes de vigencia | UR | Variación | Decreto | sha256 |', '|---|---|---|---|---|']
  let before = loaded.value as string
  const fixtures: [string, Doc][] = []
  let indexYaml = '', normYaml = ''
  for (const r of fresh) {
    const doc = await get(`https://www.impo.com.uy/bases/decretos/${r.decree.number}-${r.decree.year}?json=true`)
    const { id, url, title, ref, date } = checkDecree(r, impoJson(doc))
    fixtures.push([`impo/decreto-${r.decree.number}-${r.decree.year}.json`, doc])
    if (!norms.has(id)) normYaml += `\n- id: ${id}\n  kind: decree\n  number: "${r.decree.number}"\n  year: ${r.decree.year}\n  date: ${date}\n  title: ${JSON.stringify(title)}\n  url: ${url}\n`
    norms.add(id)
    indexYaml += `\n- series: UR\n  effective_month: ${r.month}\n  reference_month: ${ref}\n  value: ${r.value}\n  norm: ${id}\n`
    report.push(`| ${r.month} | ${r.value} | ${pct(change(before, r.value))} | [${r.decree.number}/${r.decree.year.slice(1)}](${url}) | \`${doc.sha.slice(0, 12)}…\` |`)
    before = r.value
  }
  // Everything is fetched and checked before anything is written; a rerun replaces, never duplicates.
  await saveFixtures(fixtures)
  await writeFile('data/norms.yaml', (await readFile('data/norms.yaml', 'utf8')) + normYaml)
  await writeFile('data/indices.yaml', (await readFile('data/indices.yaml', 'utf8')) + indexYaml)
  console.log([`UR de ${fresh.at(-1)!.month} (harness)`, '', `UR nueva desde [IMPO](${VALORES}), mes de vigencia (no el "correspondiente").`, '', ...report,
    ...(flags.length ? ['', '**Revisar: fuera de lo esperado**', ...flags.map(f => `- ${f}`)] : [])].join('\n'))
  // The decree confirms the value, so it is written; the job fails so someone looks before merging.
  if (flags.length) {
    console.error(`UR: ${flags.join('; ')}`)
    process.exitCode = 1
  }
}
