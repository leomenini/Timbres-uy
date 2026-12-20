// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import pg from 'pg'
import { parse } from 'yaml'

// YAML is untyped on purpose: Postgres constraints are the validation.
type Row = Record<string, any>
export type Data = { agencies: Row[]; norms: Row[]; levies: Row[]; amounts: Row[] }

// failsafe: every scalar stays a string, so amounts never pass through a float.
const readYaml = async (path: string) => parse(await readFile(path, 'utf8'), { schema: 'failsafe' })

export async function readData(dir: string): Promise<Data> {
  const amounts: Row[] = []
  for (const file of (await readdir(join(dir, 'amounts'))).filter((f) => f.endsWith('.yaml')).sort()) {
    const { levy, amounts: rows } = await readYaml(join(dir, 'amounts', file))
    rows.forEach((row: Row, i: number) => amounts.push({ ...row, levy, where: `amounts/${file} #${i + 1}` }))
  }
  return {
    agencies: await readYaml(join(dir, 'agencies.yaml')),
    norms: await readYaml(join(dir, 'norms.yaml')),
    levies: await readYaml(join(dir, 'levies.yaml')),
    amounts,
  }
}

async function insert(db: pg.ClientBase, table: string, row: Row, where: string) {
  const cols = Object.keys(row)
  const sql = `insert into ${table} (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`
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
    const row = { ...amount, levy_id: levy, validity: `[${from},${to ?? ''}]`, source_norm_id: source_norm }
    await insert(db, 'levy_amount', row, where)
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
