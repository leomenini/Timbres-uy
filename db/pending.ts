// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// npm run pending [YYYY-MM-DD]: the levies and indices without a sourced value on that day (default today).
import { readFile } from 'node:fs/promises'
import type pg from 'pg'
import { withLoadedData } from './load.ts'

type Pending = { levies: { levy: string; name: string; reason: string }[]; indices: { series: string; last: string; levies: string | null }[] }

export async function pending(db: pg.ClientBase, day: string): Promise<Pending> {
  const sql = await readFile(new URL('pending.sql', import.meta.url), 'utf8')
  return (await db.query(sql, [day])).rows[0].pending
}

if (import.meta.main) {
  const day = process.argv[2] ?? new Date().toLocaleDateString('sv')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`${day}: the date must be YYYY-MM-DD`)
  await withLoadedData(async (db) => {
    const { levies, indices } = await pending(db, day)
    console.log(`pending on ${day}: ${levies.length} levies, ${indices.length} indices`)
    for (const l of levies) console.log(`  ${l.levy.padEnd(36)} ${l.reason}`)
    for (const i of indices) console.log(`  ${i.series.padEnd(36)} last published ${i.last}${i.levies ? `; used by ${i.levies}` : ''}`)
  })
}
