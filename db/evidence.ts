// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// What `sourced` promises (D-022): the value comes from an identified official document. When that document is a
// fixture, its hash must match the manifest and the excerpt must be in its text. PDFs are checked by hash only.

import { readFileSync } from 'node:fs'
import type { Data, Doc } from './load.ts'

type Fixture = { path: string; sha: string; type: string }
export const clean = (u: string) => u.replace(':443', '').replace('?json=true', '').replace(/\/$/, '')

export const manifest = (tsv: string) =>
  new Map(tsv.split('\n').filter(Boolean).map((l) => l.split('\t')).map(([path, url, , sha, type]) => [clean(url), { path, sha, type }]))

// HTML without scripts, styles, tags or entities. IMPO's JSON strings carry HTML too (its tables).
export const plain = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&middot;/g, '·').replace(/&ordm;/g, 'º').replace(/&[a-z]+;/g, ' ')

// The fixture's readable text: strings of a JSON, or an HTML page, without markup. Lowercase, spaces collapsed.
export function fixtureText(f: Fixture, dir = 'harness/fixtures') {
  const bytes = readFileSync(`${dir}/${f.path}`)
  let t = /utf-8/i.test(f.type) ? bytes.toString('utf8') : new TextDecoder('latin1').decode(bytes)
  if (f.path.endsWith('.json')) {
    const out: string[] = [], walk = (x: unknown) => { if (typeof x === 'string') out.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk) }
    walk(JSON.parse(t))
    t = out.join(' ')
  }
  return normal(plain(t))
}
const normal = (s: string) => s.replace(/\s+/g, ' ').replace(/[“”«»]/g, '"').trim().toLowerCase()

// An excerpt may skip text with "[...]", "...", "…" or "·"; every remaining part must be in the document.
export const excerptFound = (excerpt: string, text: string) =>
  normal(excerpt).split(/\[\.\.\.\]|\.\.\.|…|·/).map((p) => p.trim()).filter((p) => p.length > 3).every((p) => text.includes(p))

export type Finding = { where: string; url: string; problem: 'hash' | 'excerpt' | 'no fixture' | 'pdf' }

// Every sourced value with its evidence, and what the check found.
export function checkEvidence(data: Data, fixtures: Map<string, Fixture>, dir = 'harness/fixtures') {
  const rows: [string, Doc][] = [
    ...[...data.amounts, ...data.brackets, ...data.rates, ...data.payments].map((r) => [String(r.where), r] as [string, Doc]),
    ...data.exemptions.map((r) => [`exemptions.yaml ${r.id}`, r] as [string, Doc]),
  ]
  const findings: Finding[] = []
  let checked = 0
  for (const [where, r] of rows) {
    const e = r.evidence as Doc | undefined
    if (r.status !== 'sourced' || !e || typeof e.url !== 'string') continue
    const f = fixtures.get(clean(e.url))
    if (!f) { findings.push({ where, url: e.url, problem: 'no fixture' }); continue }
    if (typeof e.sha256 === 'string' && e.sha256 !== f.sha) { findings.push({ where, url: e.url, problem: 'hash' }); continue }
    if (f.path.endsWith('.pdf')) { findings.push({ where, url: e.url, problem: 'pdf' }); continue }
    if (typeof e.excerpt === 'string' && !excerptFound(e.excerpt, fixtureText(f, dir))) findings.push({ where, url: e.url, problem: 'excerpt' })
    else checked++
  }
  return { checked, findings }
}
