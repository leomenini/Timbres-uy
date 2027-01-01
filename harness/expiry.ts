// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// Expiry watch: a levy whose last period ends within `days` (or already ended) with no period after it. Prints one
// issue per levy as JSON, with the title prefix; harness.yml opens the new ones and closes those that no longer apply.

import { readdir, readFile } from 'node:fs/promises'
import { parse } from 'yaml'

export const PREFIX = 'Vence sin valor nuevo: '
type Row = { from: string; to?: string; amount?: unknown; source_norm?: string; status?: string; scope?: string; method?: string }
export type Periods = { levy: string; file: string; rows: Row[] }
export type Issue = { levy: string; to: string; title: string; body: string }

const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)
const NATIONAL = 'Todo el país'
const VALUES = [['amounts', 'amounts'], ['brackets', 'periods'], ['rates', 'rates']]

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

// A payment method ends covered when a later period exists for the same scope or for the whole country.
export function expiringPayments(files: Periods[], names: Map<string, string>, today: string, days = 7): Issue[] {
  const scope = (r: Row) => r.scope ?? NATIONAL, out: Issue[] = []
  for (const f of files) {
    const open = f.rows.filter(r => r.to && r.to <= addDays(today, days) && !f.rows.some(n => n.from > r.to! && [scope(r), NATIONAL].includes(scope(n))))
    for (const [to, rs] of Map.groupBy(open, r => r.to!)) {
      const next = addDays(to, 1), name = names.get(f.levy) ?? f.levy
      out.push({
        levy: f.levy, to, title: `${PREFIX}forma de pago de ${name} (\`${f.levy}\`), hasta ${to}`,
        body: [
          `La forma de pago de \`${f.levy}\` ${to < today ? 'venció' : 'vence'} el ${to} y no hay una cargada desde el ${next} para:`, '',
          ...rs.map(r => `- ${scope(r)}: \`${r.method}\`, \`${r.source_norm ?? 'sin norma'}\` (${r.status}).`), '',
          `Está en \`${f.file}\`. El sitio todavía no muestra la forma de pago, pero \`out/data.json\` la exporta.`, '',
          `El harness cierra este issue cuando \`main\` tenga un período posterior al ${to} para ese alcance o para todo el país.`,
        ].join('\n'),
      })
    }
  }
  return out.sort((a, b) => a.to.localeCompare(b.to) || a.levy.localeCompare(b.levy))
}

export async function readPeriods(dir = 'data', kinds = VALUES) {
  const out: Periods[] = []
  for (const [sub, key] of kinds) {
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
  const issues = [...expiring(await readPeriods(), names, today), ...expiringPayments(await readPeriods('data', [['payments', 'payments']]), names, today)]
  console.error(`expiry ${today}: ${issues.length} issues${issues.length ? `: ${issues.map(i => i.title.slice(PREFIX.length)).join('; ')}` : ''}`)
  console.log(JSON.stringify({ prefix: PREFIX, issues }, null, 2))
}
