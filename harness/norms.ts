// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// Norms adapter: every IMPO norm or article that data/norms.yaml cites is fetched again and its notes (redacción dada,
// derogado, reglamentado...) and text are compared with the fixture. Extracted values are compared, never the hash.
// A change rewrites the fixture and goes in the PR; an excerpt that no longer appears fails the job. It never edits data/.

import { readFile } from 'node:fs/promises'
import { parse } from 'yaml'
import { clean, excerptFound, manifest, plain } from '../db/evidence.ts'
import { checkDoc, fetchUrl, fixturePath } from './fixture.ts'
import { get, impoJson, saveFixtures, type Doc } from './lib.ts'

export type View = { notes: string[]; text: string }
export type Cite = { norm: string; article?: string; excerpt: string }
export type Base = { path: string; view?: View }

const flat = (s: unknown) => plain(String(s ?? '')).replace(/\s+/g, ' ').trim()
const sentences = (s: unknown) => flat(s).split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ])/).filter(Boolean)
const unaccent = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
const FLAG = /derogad|redaccion dada|sustituid|agregad|reglamentad|vigencia/i

// An article's JSON is flat; a whole norm has `articulos[]` and its own `referenciasNorma`.
export function view(json: any): View {
  const arts: any[] = json.articulos ?? []
  return {
    notes: [json.notasArticulo, json.referenciasNorma, ...arts.map(a => a.notasArticulo)].flatMap(sentences),
    text: flat([json.textoArticulo, ...arts.map(a => a.textoArticulo)].join(' ')),
  }
}

// The IMPO URL of each norm and article in data/norms.yaml, with the excerpts that quote it.
export function collect(norms: any[]) {
  const urls = new Map<string, Cite[]>()
  const add = (url: string, cite?: Cite) => {
    if (!/impo\.com\.uy\/bases\//.test(url)) return
    const key = fetchUrl(url)
    urls.set(key, [...(urls.get(key) ?? []), ...(cite ? [cite] : [])])
  }
  for (const n of norms) {
    add(n.url)
    for (const a of n.articles ?? []) add(a.url, a.excerpt ? { norm: n.id, article: String(a.article), excerpt: a.excerpt } : undefined)
  }
  return urls
}

// Each part of the excerpt ("[...]" skips text) must be in the article's text, or in its notes (one excerpt quotes them).
export const excerptOk = (excerpt: string, v: View) =>
  [v.text, v.notes.join(' ')].some(t => excerptFound(excerpt, t.toLowerCase().replace(/[“”«»]/g, '"')))

export function diff(old: View, now: View) {
  const added = now.notes.filter(n => !old.notes.includes(n)), gone = old.notes.filter(n => !now.notes.includes(n)), text = old.text !== now.text
  return { added, gone, text, changed: !!(added.length || gone.length || text), flagged: added.some(n => FLAG.test(unaccent(n))) }
}

export type Diff = ReturnType<typeof diff>
export type Result = {
  total: number
  changed: { url: string; path: string; doc: Doc; d: Diff }[]
  fresh: { url: string; path: string; doc: Doc }[]
  failed: { url: string; cite: Cite }[]
  blocked: { url: string; why: string }[]
}

export async function inspect(urls: Map<string, Cite[]>, load: (url: string) => Promise<Doc>, base: (url: string) => Promise<Base>): Promise<Result> {
  const r: Result = { total: urls.size, changed: [], fresh: [], failed: [], blocked: [] }
  for (const [url, cites] of urls) {
    let doc: Doc
    try { doc = await load(url) } catch (e) { r.blocked.push({ url, why: (e as Error).message }); continue }
    const json = impoJson(doc)
    if (!json) { r.blocked.push({ url, why: 'login de IMPO' }); continue }
    const now = view(json), { path, view: old } = await base(url)
    checkDoc(doc, path)
    for (const cite of cites) if (!excerptOk(cite.excerpt, now)) r.failed.push({ url, cite })
    if (!old) r.fresh.push({ url, path, doc })
    else {
      const d = diff(old, now)
      if (d.changed) r.changed.push({ url, path, doc, d })
    }
  }
  r.changed.sort((a, b) => Number(b.d.flagged) - Number(a.d.flagged))
  return r
}

export const unreadable = (r: Result) => r.blocked.length * 2 > r.total

const show = (url: string) => url.replace('?json=true', '')
const quote = (s: string) => s.length > 400 ? `${s.slice(0, 400)}…` : s

export function report(r: Result) {
  const out = [`Normas: ${r.changed.length} cambios en IMPO, ${r.fresh.length} fixtures nuevas`, '',
    'Normas y artículos citados en `data/norms.yaml`, vueltos a leer en [IMPO](https://www.impo.com.uy/). Se comparan las notas y el texto, no el hash. Si `data/` cita el sha256 de un fixture que cambió, hay que actualizarlo.']
  if (r.changed.length) {
    out.push('', '## Cambios')
    for (const { url, path, d } of r.changed) {
      out.push('', `### ${d.flagged ? '**Resaltado** ' : ''}[${show(url)}](${show(url)}) (\`${path}\`)`)
      out.push(...d.added.map(n => `- Nota nueva: ${quote(n)}`), ...d.gone.map(n => `- Nota que ya no está: ${quote(n)}`))
      out.push(d.text ? '- El texto cambió.' : '- El texto no cambió.')
    }
  }
  if (r.fresh.length) out.push('', '## Fixtures nuevas', '', ...r.fresh.map(f => `- [${show(f.url)}](${show(f.url)}) (\`${f.path}\`)`))
  out.push(...problems(r))
  return out.join('\n')
}

// What needs a person even when no fixture changed.
export function problems(r: Result) {
  const out: string[] = []
  if (r.failed.length) out.push('', '## Extractos que ya no aparecen', '', ...r.failed.map(f => `- \`${f.cite.norm}\`${f.cite.article ? ` art. ${f.cite.article}` : ''}, [${show(f.url)}](${show(f.url)}): "${quote(f.cite.excerpt)}"`))
  if (r.blocked.length) out.push('', '## Sin acceso', '', ...r.blocked.map(b => `- [${show(b.url)}](${show(b.url)}): ${b.why}`))
  return out
}

if (import.meta.main) {
  const urls = collect(parse(await readFile('data/norms.yaml', 'utf8')))
  const known = manifest(await readFile('harness/fixtures/manifest.tsv', 'utf8'))
  const base = async (url: string): Promise<Base> => {
    const k = known.get(clean(url))
    if (!k) return { path: fixturePath(url) }
    const raw = await readFile(`harness/fixtures/${k.path}`)
    return { path: k.path, view: view(impoJson({ raw, contentType: k.type } as Doc)) }
  }
  // A whole law can take over 30 s on IMPO; an article takes a few seconds.
  const r = await inspect(urls, url => get(url, { timeout: /\/\d+-\d{4}\?/.test(url) ? 120_000 : 30_000 }), base)
  if (unreadable(r)) {
    console.error(`norms: ${r.blocked.length} of ${r.total} URLs without access; IMPO may be down or have changed. Nothing written.\n${r.blocked.map(b => `- ${b.url}: ${b.why}`).join('\n')}`)
    process.exit(1)
  }
  if (!r.changed.length && !r.fresh.length) {
    console.error(`norms: nothing new (${r.total - r.blocked.length} checked)`)
    if (r.failed.length || r.blocked.length) console.error(problems(r).join('\n'))
  } else {
    await saveFixtures([...r.changed, ...r.fresh].map(x => [x.path, x.doc]))
    console.log(report(r))
  }
  if (r.failed.length) process.exitCode = 1
}
