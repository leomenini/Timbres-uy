// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// npm run harness:fixture <url> [path] [--replace]: saves one official document as a fixture, records it in the
// manifest and prints the evidence block for data/. Only official hosts; never the Diario Oficial's avisos.

import { readFile } from 'node:fs/promises'
import { clean, manifest } from '../db/evidence.ts'
import { get, impoJson, saveFixtures, type Doc } from './lib.ts'

const FOLDERS: [RegExp, string][] = [
  [/^www\.impo\.com\.uy\/bases\//, 'impo'],
  [/^www\.poderjudicial\.gub\.uy\//, 'poder-judicial'],
  [/^medios\.presidencia\.gub\.uy\//, 'presidencia'],
  [/^www\.gub\.uy\/direccion-general-impositiva\//, 'dgi'],
  [/^www\.gub\.uy\/tramites\//, 'gub-uy'],
  [/^portal\.dgr\.gub\.uy\//, 'dgr'],
  [/^www\.bps\.gub\.uy\//, 'bps'],
  [/^www\.cjppu\.org\.uy\//, 'cjppu'],
  [/^www\.cajanotarial\.org\.uy\//, 'caja-notarial'],
]
const IMPO_KIND: Record<string, string> = { leyes: 'ley', decretos: 'decreto', 'decretos-ley': 'decreto-ley', constitucion: 'constitucion' }

// IMPO norms always as JSON: the HTML page is a viewer.
export const fetchUrl = (url: string) =>
  /impo\.com\.uy\/bases\//.test(url) ? url.replace(/[?&]json=[^&]*/i, '').replace(/\/$/, '') + '?json=true' : url

// Where the fixture goes: the source's folder plus the repo's naming (ley-17738-2004-art71.json, 2026-07-mef_412.pdf).
export function fixturePath(url: string, name?: string) {
  const u = new URL(url), key = u.host.replace(/:443$/, '') + u.pathname
  if (/\/diariooficial\//.test(u.pathname)) throw new Error('the Diario Oficial PDFs carry personal data: keep only URL, page, excerpt and hash')
  const folder = FOLDERS.find(([re]) => re.test(key))?.[1]
  if (!folder) throw new Error(`${u.host} is not an official source in the list; private sources keep only value, URL, date and hash`)
  if (name) {
    if (!new RegExp(`^${folder}/[\\w.-]+$`).test(name)) throw new Error(`${name}: the path must be ${folder}/<name>.<ext>`)
    return name
  }
  const impo = /^\/bases\/([a-z-]+)\/(\d+-\d{4})(?:\/(\d+))?\/?$/.exec(u.pathname)
  if (folder === 'impo' && impo && IMPO_KIND[impo[1]]) return `impo/${IMPO_KIND[impo[1]]}-${impo[2]}${impo[3] ? `-art${impo[3]}` : ''}.json`
  const pres = /\/legal\/(\d{4})\/decretos\/(\d{2})\/([\w-]+\.pdf)$/.exec(u.pathname)
  if (pres) return `presidencia/${pres[1]}-${pres[2]}-${pres[3]}`
  const tramite = /^\/tramites\/([\w-]+)\/?$/.exec(u.pathname)
  if (folder === 'gub-uy' && tramite && !u.search) return `gub-uy/tramite-${tramite[1]}.html`
  const last = u.pathname.split('/').pop() ?? ''
  if (folder !== 'impo' && /^[\w.-]+\.(pdf|html?)$/.test(last) && !u.search) return `${folder}/${last}`
  throw new Error(`no default name for ${url}: pass one, e.g. ${folder}/<name>.<ext>`)
}

// The bytes are what the path promises: IMPO's JSON (not its login page), a PDF, or a page that isn't a login.
export function checkDoc(d: Doc, path: string) {
  if (path.endsWith('.json') && impoJson(d) === null) throw new Error(`${d.url}: no access (IMPO's login page or not JSON); try again later`)
  if (path.endsWith('.pdf') && d.raw.subarray(0, 5).toString() !== '%PDF-') throw new Error(`${d.url}: not a PDF (${d.contentType})`)
  if (/\.html?$/.test(path) && /innovasafe\/Login|<title>\s*Ingreso - IMPO/i.test(d.raw.toString('latin1'))) throw new Error(`${d.url}: login page`)
}

export const evidenceYaml = (d: Doc) =>
  ['evidence:', `  url: ${d.url}`, `  sha256: ${d.sha}`, '  excerpt: ', `  captured_at: ${d.fetchedAt}`].join('\n')

if (import.meta.main) {
  const args = process.argv.slice(2), replace = args.includes('--replace')
  const [url, name] = args.filter(a => a !== '--replace')
  if (!url) {
    console.error('usage: npm run harness:fixture <url> [path] [--replace]')
    process.exit(2)
  }
  const target = fetchUrl(url), known = manifest(await readFile('harness/fixtures/manifest.tsv', 'utf8')).get(clean(target))
  const path = known && !name ? known.path : fixturePath(target, name)
  if (known && !replace) {
    console.error(`already a fixture: ${known.path} (sha256 ${known.sha}). Pass --replace to download it again.`)
    process.exit(1)
  }
  const doc = await get(target)
  checkDoc(doc, path)
  await saveFixtures([[path, doc]])
  if (known && known.sha !== doc.sha) console.error(`changed: ${known.sha} → ${doc.sha}; the evidence that cites it must be updated`)
  console.error(`saved harness/fixtures/${path} (${doc.raw.length} bytes, ${doc.contentType})`)
  console.log(evidenceYaml(doc))
}
