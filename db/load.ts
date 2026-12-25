// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import pg from 'pg'
import { parse } from 'yaml'

// YAML is untyped on purpose: Postgres constraints are the validation.
type Row = Record<string, any>
export type Data = {
  agencies: Row[]
  norms: Row[]
  levies: Row[]
  amounts: Row[]
  brackets: Row[]
  rates: Row[]
  payments: Row[]
  exemptions: Row[]
  indices: Row[]
  procedures: Row[]
  salesAgents: Row[]
}

// failsafe: every scalar stays a string, so amounts never pass through a float.
const readYaml = async (path: string) => parse(await readFile(path, 'utf8'), { schema: 'failsafe' })

const ifMissing = <T>(fallback: T) => (err: any): T => {
  if (err.code === 'ENOENT') return fallback
  throw err
}

const yamlFiles = async (dir: string) =>
  (await readdir(dir).catch(ifMissing<string[]>([]))).filter((f) => f.endsWith('.yaml')).sort()

// Each file in `sub` yields rows; `where` points back to the file and row for error messages.
async function readEach(dir: string, sub: string, rowsOf: (doc: any, file: string) => Row[]) {
  const out: Row[] = []
  for (const file of await yamlFiles(join(dir, sub))) {
    const rows = rowsOf(await readYaml(join(dir, sub, file)), file)
    rows.forEach((row, i) => out.push({ ...row, where: `${sub}/${file} #${i + 1}` }))
  }
  return out
}

export async function readData(dir: string): Promise<Data> {
  return {
    agencies: await readYaml(join(dir, 'agencies.yaml')),
    norms: await readYaml(join(dir, 'norms.yaml')),
    levies: await readYaml(join(dir, 'levies.yaml')),
    amounts: await readEach(dir, 'amounts', (doc) => doc.amounts.map((row: Row) => ({ ...row, levy: doc.levy }))),
    brackets: await readEach(dir, 'brackets', (doc) => doc.periods.map((row: Row) => ({ ...row, levy: doc.levy }))),
    rates: await readEach(dir, 'rates', (doc) => doc.rates.map((row: Row) => ({ ...row, levy: doc.levy }))),
    payments: await readEach(dir, 'payments', (doc) => doc.payments.map((row: Row) => ({ ...row, levy: doc.levy }))),
    exemptions: await readYaml(join(dir, 'exemptions.yaml')).catch(ifMissing([])),
    indices: await readYaml(join(dir, 'indices.yaml')).catch(ifMissing([])),
    procedures: await readEach(dir, 'procedures', (doc, file) =>
      doc.map((row: Row, i: number) => ({ ...row, sheet: file.slice(0, -'.yaml'.length), position: String(i + 1) })),
    ),
    salesAgents: await readEach(dir, 'sales-agents', (doc) => doc.agents.map((row: Row) => ({ ...row, agency: doc.agency, evidence: doc.evidence }))),
  }
}

const validity = (from: string, to?: string) => `[${from},${to ?? ''}]`

async function insert(db: pg.ClientBase, table: string, row: Row, where: string) {
  const cols = Object.keys(row)
  const sql = `insert into ${table} (${cols.map(pg.escapeIdentifier).join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`
  try {
    await db.query(sql, Object.values(row))
  } catch (err: any) {
    throw new Error(`${where}: ${err.message}${err.detail ? ` (${err.detail})` : ''}`)
  }
}

export async function load(db: pg.ClientBase, data: Data) {
  await db.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'))
  for (const agency of data.agencies) await insert(db, 'agency', agency, `agencies.yaml ${agency.id}`)
  for (const { articles = [], ...norm } of data.norms) {
    await insert(db, 'norm', norm, `norms.yaml ${norm.id}`)
    for (const article of articles) {
      await insert(db, 'norm_article', { norm_id: norm.id, ...article }, `norms.yaml ${norm.id} art. ${article.article}`)
    }
  }
  for (const { agency, basis, ...levy } of data.levies) {
    const row = { ...levy, agency_id: agency, basis_norm_id: basis?.norm, basis_article: basis?.article }
    await insert(db, 'levy', row, `levies.yaml ${levy.id}`)
  }
  for (const { levy, from, to, source_norm, where, ...amount } of data.amounts) {
    const row = { ...amount, levy_id: levy, validity: validity(from, to), source_norm_id: source_norm }
    await insert(db, 'levy_amount', row, where)
  }
  for (const { levy, from, to, source_norm, rows = [], where, ...period } of data.brackets) {
    for (const [i, bracket] of rows.entries()) {
      const row = { ...period, ...bracket, levy_id: levy, validity: validity(from, to), source_norm_id: source_norm }
      await insert(db, 'levy_bracket', row, `${where} row ${i + 1}`)
    }
  }
  for (const { levy, from, to, source_norm, base_month, where, ...rate } of data.rates) {
    const row = {
      ...rate,
      levy_id: levy,
      validity: validity(from, to),
      source_norm_id: source_norm,
      base_month: base_month && `${base_month}-01`,
    }
    await insert(db, 'levy_rate', row, where)
  }
  for (const { levy, from, to, source_norm, where, ...payment } of data.payments) {
    const row = { ...payment, levy_id: levy, validity: validity(from, to), source_norm_id: source_norm }
    await insert(db, 'levy_payment', row, where)
  }
  for (const { levy, norm, from, to, ...exemption } of data.exemptions) {
    const row = { ...exemption, levy_id: levy, norm_id: norm, validity: validity(from, to) }
    await insert(db, 'levy_exemption', row, `exemptions.yaml ${exemption.id}`)
  }
  for (const { effective_month, reference_month, norm, ...index } of data.indices) {
    const row = {
      ...index,
      effective_month: `${effective_month}-01`,
      reference_month: reference_month && `${reference_month}-01`,
      norm_id: norm,
    }
    await insert(db, 'economic_index', row, `indices.yaml ${index.series} ${effective_month}`)
  }
  for (const { items = [], gaps = [], where, ...procedure } of data.procedures) {
    await insert(db, 'procedure', procedure, where)
    for (const [i, { levy, exemption, exemptions = [], ...item }] of items.entries()) {
      const key = { procedure_id: procedure.id, position: String(i + 1) }
      const at = `${where} item ${i + 1}`
      const row = { ...item, ...key, sheet: procedure.sheet, levy_id: levy, exemption_id: exemption }
      await insert(db, 'procedure_item', row, at)
      for (const id of exemptions) await insert(db, 'procedure_item_exemption', { ...key, exemption_id: id }, at)
    }
    for (const [i, { levy, ...gap }] of gaps.entries()) {
      await insert(db, 'procedure_gap', { ...gap, procedure_id: procedure.id, levy_id: levy }, `${where} gap ${i + 1}`)
    }
  }
  for (const { agency, location, evidence, where, ...agent } of data.salesAgents) {
    const row = {
      ...agent,
      agency_id: agency,
      latitude: location?.latitude,
      longitude: location?.longitude,
      location_source: location?.source,
      location_precision: location?.precision,
      evidence,
    }
    await insert(db, 'sales_agent', row, where)
  }
  const { rows: misplaced } = await db.query(
    `select a.sheet, a.name from procedure a join procedure p on p.sheet = a.sheet
     where a.origin = 'added' and p.origin = 'printed' and p.position > a.position limit 1`,
  )
  if (misplaced.length) {
    throw new Error(`procedures/${misplaced[0].sheet}.yaml: added row "${misplaced[0].name}" comes before printed rows`)
  }
  // D-020: a note that keeps repeating is a missing field.
  const { rows: repeated } = await db.query(
    `select sheet, note, count(*) as n from procedure_item where note is not null group by sheet, note having count(*) >= 3 limit 1`,
  )
  if (repeated.length) {
    throw new Error(`procedures/${repeated[0].sheet}.yaml: note "${repeated[0].note}" repeats ${repeated[0].n} times; model it as a field (D-020)`)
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
  } catch (err: any) {
    console.error(err.message)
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
