// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// Expiry watch: a levy whose last period ends within `days` (or already ended) with no period after it. Prints one
// issue per levy as JSON, with the title prefix; harness.yml opens the new ones and closes those that no longer apply.

import { readdir, readFile } from 'node:fs/promises'
import { parse } from 'yaml'

export const PREFIX = 'Vence sin valor nuevo: '
type Row = { from: string; to?: string; amount?: unknown; source_norm?: string; status?: string }
export type Periods = { levy: string; file: string; rows: Row[] }
export type Issue = { levy: string; to: string; title: string; body: string }

const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)

export function expiring(files: Periods[], names: Map<string, string>, today: string, days = 7): Issue[] {
  const byLevy = Map.groupBy(files, f => f.levy), out: Issue[] = []
  for (const [levy, fs] of byLevy) {
    const rows = fs.flatMap(f => f.rows.map(r => ({ ...r, file: f.file })))
    if (rows.some(r => !r.to)) continue
    const last = rows.toSorted((a, b) => String(a.to).localeCompare(String(b.to))).at(-1)!, to = String(last.to)
    if (to > addDays(today, days)) continue
    const next = addDays(to, 1), name = names.get(levy) ?? levy
    out.push({
      levy, to, title: `${PREFIX}${name} (\`${levy}\`), hasta ${to}`,
      body: [
        `El último valor de \`${levy}\` ${to < today ? 'venció' : 'vence'} el ${to} y no hay uno cargado desde el ${next}.`, '',
        `- Último período: ${last.from} a ${to}${last.amount !== undefined ? `, $ ${last.amount}` : ''}, \`${last.source_norm ?? 'sin norma'}\` (${last.status}), en \`${last.file}\`.`,
        `- Desde el ${next} el sitio lo marca pendiente (D-019).`,
        '- Dónde buscar el valor nuevo: `docs/sources.md`, "Resumen de la estrategia por gravamen".', '',
        `El harness cierra este issue cuando \`main\` tenga un período posterior al ${to}.`,
      ].join('\n'),
    })
  }
  return out.sort((a, b) => a.to.localeCompare(b.to) || a.levy.localeCompare(b.levy))
}

export async function readPeriods(dir = 'data') {
  const out: Periods[] = []
  for (const [sub, key] of [['amounts', 'amounts'], ['brackets', 'periods'], ['rates', 'rates']]) {
    for (const f of (await readdir(`${dir}/${sub}`)).filter(f => f.endsWith('.yaml')).sort()) {
      const y = parse(await readFile(`${dir}/${sub}/${f}`, 'utf8'))
      out.push({ levy: y.levy, file: `data/${sub}/${f}`, rows: y[key] ?? [] })
    }
  }
  return out
}

if (import.meta.main) {
  const today = process.argv[2] ?? new Date().toLocaleString('en-CA', { timeZone: 'America/Montevideo' }).slice(0, 10)
  const names = new Map((parse(await readFile('data/levies.yaml', 'utf8')) as any[]).map(l => [l.id, l.name]))
  const issues = expiring(await readPeriods(), names, today)
  console.error(`expiry ${today}: ${issues.length} levies${issues.length ? `: ${issues.map(i => i.levy).join(', ')}` : ''}`)
  console.log(JSON.stringify({ prefix: PREFIX, issues }, null, 2))
}
