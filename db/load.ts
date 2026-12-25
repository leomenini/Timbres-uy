// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import pg from 'pg'
import { parse } from 'yaml'

// What YAML (failsafe) can hold. A Doc is one mapping as written in data/, not yet validated:
// TypeScript only checks the shape here; Postgres constraints decide what is valid.
export type Yaml = string | Yaml[] | Doc
export type Doc = { [key: string]: Yaml | undefined }
type SqlRow = Record<string, Yaml | undefined>
export type Data = Record<'agencies' | 'norms' | 'levies' | 'amounts' | 'brackets' | 'rates' | 'payments' | 'exemptions' | 'indices' | 'procedures' | 'salesAgents', Doc[]>

// A load failure that says where (file and row) and, when Postgres rejected it, which constraint and column.
export class LoadError extends Error {
  readonly where: string
  readonly reason: string
  readonly constraint?: string
  readonly column?: string
  constructor(where: string, reason: string, constraint?: string, column?: string) {
    super(`${where}: ${reason}`)
    this.where = where
    this.reason = reason
    this.constraint = constraint
    this.column = column
  }
}

const isDoc = (v: unknown): v is Doc => typeof v === 'object' && v !== null && !Array.isArray(v)
const doc = (v: unknown, where: string): Doc => {
  if (!isDoc(v)) throw new LoadError(where, 'expected a mapping')
  return v
}
const docs = (v: unknown, where: string): Doc[] => {
  if (v === undefined) return []
  if (!Array.isArray(v)) throw new LoadError(where, 'expected a list')
  return v.map((x, i) => doc(x, `${where} #${i + 1}`))
}
const str = (v: Yaml | undefined) => (typeof v === 'string' ? v : undefined)
const strs = (v: Yaml | undefined, where: string): string[] => {
  if (v === undefined) return []
  if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) throw new LoadError(where, 'expected a list of ids')
  return v as string[]
}
const maybeDoc = (v: Yaml | undefined, where: string) => (v === undefined ? undefined : doc(v, where))

// failsafe: every scalar stays a string, so amounts never pass through a float.
const readYaml = async (path: string): Promise<unknown> => parse(await readFile(path, 'utf8'), { schema: 'failsafe' })

const ifMissing = <T>(fallback: T) => (err: unknown): T => {
  if ((err as NodeJS.ErrnoException).code === 'ENOENT') return fallback
  throw err
}

const yamlFiles = async (dir: string) =>
  (await readdir(dir).catch(ifMissing<string[]>([]))).filter((f) => f.endsWith('.yaml')).sort()

// Each file in `sub` yields rows; `where` points back to the file and row for error messages.
async function readEach(dir: string, sub: string, rowsOf: (doc: unknown, file: string) => Doc[]) {
  const out: Doc[] = []
  for (const file of await yamlFiles(join(dir, sub))) {
    const rows = rowsOf(await readYaml(join(dir, sub, file)), `${sub}/${file}`)
    rows.forEach((row, i) => out.push({ ...row, where: `${sub}/${file} #${i + 1}` }))
  }
  return out
}

// Files like amounts/<levy>.yaml: `levy` plus a list under `key`; each row gets the levy.
const perLevy = (key: string) => (d: unknown, file: string) => {
  const f = doc(d, file)
  return docs(f[key], file).map((row) => ({ ...row, levy: f.levy }))
}

export async function readData(dir: string): Promise<Data> {
  return {
    agencies: docs(await readYaml(join(dir, 'agencies.yaml')), 'agencies.yaml'),
    norms: docs(await readYaml(join(dir, 'norms.yaml')), 'norms.yaml'),
    levies: docs(await readYaml(join(dir, 'levies.yaml')), 'levies.yaml'),
    amounts: await readEach(dir, 'amounts', perLevy('amounts')),
    brackets: await readEach(dir, 'brackets', perLevy('periods')),
    rates: await readEach(dir, 'rates', perLevy('rates')),
    payments: await readEach(dir, 'payments', perLevy('payments')),
    exemptions: docs(await readYaml(join(dir, 'exemptions.yaml')).catch(ifMissing([])), 'exemptions.yaml'),
    indices: docs(await readYaml(join(dir, 'indices.yaml')).catch(ifMissing([])), 'indices.yaml'),
    procedures: await readEach(dir, 'procedures', (d, file) =>
      docs(d, file).map((row, i) => ({ ...row, sheet: file.slice('procedures/'.length, -'.yaml'.length), position: String(i + 1) })),
    ),
    salesAgents: await readEach(dir, 'sales-agents', (d, file) => {
      const f = doc(d, file)
      return docs(f.agents, file).map((row) => ({ ...row, agency: f.agency, evidence: f.evidence }))
    }),
  }
}

const validity = (from?: Yaml, to?: Yaml) => `[${str(from) ?? ''},${str(to) ?? ''}]`
const month = (m?: Yaml) => str(m) && `${str(m)}-01`

async function insert(db: pg.ClientBase, table: string, row: SqlRow, where: string) {
  const cols = Object.keys(row)
  const sql = `insert into ${table} (${cols.map(pg.escapeIdentifier).join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`
  try {
    await db.query(sql, Object.values(row))
  } catch (err) {
    if (!(err instanceof pg.DatabaseError)) throw err
    throw new LoadError(where, `${err.message}${err.detail ? ` (${err.detail})` : ''}`, err.constraint, err.column)
  }
}

export async function load(db: pg.ClientBase, data: Data) {
  await db.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'))
  for (const agency of data.agencies) await insert(db, 'agency', agency, `agencies.yaml ${str(agency.id)}`)
  for (const { articles, ...norm } of data.norms) {
    const at = `norms.yaml ${str(norm.id)}`
    await insert(db, 'norm', norm, at)
    for (const article of docs(articles, at)) await insert(db, 'norm_article', { norm_id: norm.id, ...article }, `${at} art. ${str(article.article)}`)
  }
  for (const { agency, basis, ...levy } of data.levies) {
    const at = `levies.yaml ${str(levy.id)}`, b = maybeDoc(basis, at)
    await insert(db, 'levy', { ...levy, agency_id: agency, basis_norm_id: b?.norm, basis_article: b?.article }, at)
  }
  for (const { levy, from, to, source_norm, where, ...amount } of data.amounts) {
    await insert(db, 'levy_amount', { ...amount, levy_id: levy, validity: validity(from, to), source_norm_id: source_norm }, str(where)!)
  }
  for (const { levy, from, to, source_norm, rows, where, ...period } of data.brackets) {
    for (const [i, bracket] of docs(rows, str(where)!).entries()) {
      const row = { ...period, ...bracket, levy_id: levy, validity: validity(from, to), source_norm_id: source_norm }
      await insert(db, 'levy_bracket', row, `${str(where)} row ${i + 1}`)
    }
  }
  for (const { levy, from, to, source_norm, base_month, where, ...rate } of data.rates) {
    const row = { ...rate, levy_id: levy, validity: validity(from, to), source_norm_id: source_norm, base_month: month(base_month) }
    await insert(db, 'levy_rate', row, str(where)!)
  }
  for (const { levy, from, to, source_norm, where, ...payment } of data.payments) {
    await insert(db, 'levy_payment', { ...payment, levy_id: levy, validity: validity(from, to), source_norm_id: source_norm }, str(where)!)
  }
  for (const { levy, norm, from, to, ...exemption } of data.exemptions) {
    await insert(db, 'levy_exemption', { ...exemption, levy_id: levy, norm_id: norm, validity: validity(from, to) }, `exemptions.yaml ${str(exemption.id)}`)
  }
  for (const { effective_month, reference_month, norm, ...index } of data.indices) {
    const row = { ...index, effective_month: month(effective_month), reference_month: month(reference_month), norm_id: norm }
    await insert(db, 'economic_index', row, `indices.yaml ${str(index.series)} ${str(effective_month)}`)
  }
  for (const { items, gaps, where, ...procedure } of data.procedures) {
    const w = str(where)!
    await insert(db, 'procedure', procedure, w)
    for (const [i, { levy, exemption, exemptions, ...item }] of docs(items, w).entries()) {
      const key = { procedure_id: procedure.id, position: String(i + 1) }, at = `${w} item ${i + 1}`
      await insert(db, 'procedure_item', { ...item, ...key, sheet: procedure.sheet, levy_id: levy, exemption_id: exemption }, at)
      for (const id of strs(exemptions, at)) await insert(db, 'procedure_item_exemption', { ...key, exemption_id: id }, at)
    }
    for (const [i, { levy, ...gap }] of docs(gaps, w).entries()) {
      await insert(db, 'procedure_gap', { ...gap, procedure_id: procedure.id, levy_id: levy }, `${w} gap ${i + 1}`)
    }
  }
  for (const { agency, location, evidence, where, ...agent } of data.salesAgents) {
    const w = str(where)!, l = maybeDoc(location, w)
    const row = { ...agent, agency_id: agency, latitude: l?.latitude, longitude: l?.longitude, location_source: l?.source, location_precision: l?.precision, evidence }
    await insert(db, 'sales_agent', row, w)
  }
  const { rows: misplaced } = await db.query(
    `select a.sheet, a.name from procedure a join procedure p on p.sheet = a.sheet
     where a.origin = 'added' and p.origin = 'printed' and p.position > a.position limit 1`,
  )
  if (misplaced.length) {
    throw new LoadError(`procedures/${misplaced[0].sheet}.yaml`, `added row "${misplaced[0].name}" comes before printed rows`)
  }
  // D-020: a note that keeps repeating is a missing field.
  const { rows: repeated } = await db.query(
    `select sheet, note, count(*) as n from procedure_item where note is not null group by sheet, note having count(*) >= 3 limit 1`,
  )
  if (repeated.length) {
    throw new LoadError(`procedures/${repeated[0].sheet}.yaml`, `note "${repeated[0].note}" repeats ${repeated[0].n} times; model it as a field (D-020)`)
  }
}

// Loads data/ into the database PG* points to, then runs `then` in the same transaction.
export async function withLoadedData(then: (db: pg.ClientBase, data: Data) => Promise<void>) {
  const db = new pg.Client()
  await db.connect()
  try {
    const data = await readData('data')
    await db.query('begin')
    await load(db, data)
    await then(db, data)
    await db.query('commit')
  } catch (err) {
    if (!(err instanceof Error)) throw err
    const extra = err instanceof LoadError ? [err.constraint && `constraint ${err.constraint}`, err.column && `column ${err.column}`].filter(Boolean).join(', ') : ''
    console.error(extra ? `${err.message} [${extra}]` : err.message)
    process.exitCode = 1
  } finally {
    await db.end()
  }
}

if (import.meta.main) {
  await withLoadedData(async (_, data) => {
    const counts = Object.entries(data).map(([k, rows]) => `${rows.length} ${k}`)
    console.log(`loaded: ${counts.join(', ')}`)
  })
}
