// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import type pg from 'pg'
import { withLoadedData } from './load.ts'

export async function exportData(db: pg.ClientBase) {
  const { rows } = await db.query(await readFile(new URL('export.sql', import.meta.url), 'utf8'))
  return rows[0].data
}

if (import.meta.main) {
  await withLoadedData(async (db) => {
    await mkdir('out', { recursive: true })
    await writeFile('out/data.json', `${JSON.stringify(await exportData(db), null, 2)}\n`)
    console.log('exported: out/data.json')
  })
}
