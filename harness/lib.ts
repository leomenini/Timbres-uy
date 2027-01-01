// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

// What every adapter shares: the network conventions of docs/sources.md, IMPO's JSON check and the fixtures.

import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export const UA = 'TimbresUY/0.1 (+https://github.com/leomenini/Timbres-uy)'
const MANIFEST = 'harness/fixtures/manifest.tsv'

export type Doc = { url: string; raw: Buffer; contentType: string; sha: string; fetchedAt: string }
type Opts = { fetch?: typeof fetch; sleep?: (ms: number) => Promise<unknown>; gap?: number; tries?: number; timeout?: number }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const lastHit = new Map<string, number>()

// Tests only: HARNESS_ORIGIN sends every request to a local server as /<host><path>, without pauses.
const LOCAL = process.env.HARNESS_ORIGIN
if (LOCAL && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(LOCAL)) throw new Error(`HARNESS_ORIGIN must be a local server, not ${LOCAL}`)

// One request per second per host, 30 s timeout by default, up to 3 retries with a growing wait on network errors, 5xx
// and 429. A 4xx is final. Node's fetch already decompresses gzip, so the hash is over the decoded bytes.
export async function get(url: string, { fetch: f = fetch, sleep: wait = sleep, gap = 1000, tries = 3, timeout = 30_000 }: Opts = {}): Promise<Doc> {
  const u = new URL(url), host = u.host, target = LOCAL ? `${LOCAL}/${host}${u.pathname}${u.search}` : url
  if (LOCAL) gap = 0
  for (let attempt = 0; ; attempt++) {
    const due = (lastHit.get(host) ?? 0) + gap - Date.now()
    if (due > 0) await wait(due)
    lastHit.set(host, Date.now())
    let res: Response | undefined, err: unknown
    try {
      res = await f(target, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeout) })
    } catch (e) { err = e }
    if (res?.ok) {
      const raw = Buffer.from(await res.arrayBuffer())
      return { url, raw, contentType: res.headers.get('content-type') ?? '', sha: createHash('sha256').update(raw).digest('hex'), fetchedAt: new Date().toISOString().slice(0, 19) + 'Z' }
    }
    const retry = !res || res.status >= 500 || res.status === 429
    if (!retry || attempt >= tries) throw new Error(`${url}: ${res ? `HTTP ${res.status}` : String(err)}`)
    await wait(LOCAL ? 1 : 2000 * 2 ** attempt)
  }
}

export const decode = (d: Pick<Doc, 'raw' | 'contentType'>) =>
  new TextDecoder(/charset=([\w-]+)/i.exec(d.contentType)?.[1] ?? 'utf-8').decode(d.raw)

// IMPO answers 200 with its login page for a norm that doesn't exist yet: only a JSON body that parses counts.
export function impoJson(d: Doc) {
  if (!/application\/json/i.test(d.contentType)) return null
  const text = decode(d)
  try { return JSON.parse(text) } catch {}
  // Some articles carry raw line breaks inside strings, which JSON forbids.
  try { return JSON.parse(text.replace(/[\u0000-\u001f]/g, ' ')) } catch { return null }
}

// The manifest keeps one line per fixture: a rerun replaces it instead of adding another.
export const upsertManifest = (tsv: string, line: string) => {
  const path = line.split('\t')[0], rows = tsv.split('\n').filter(l => l && l.split('\t')[0] !== path)
  return [...rows, line].join('\n') + '\n'
}

// Writes the fixtures and their manifest lines. Callers fetch and check everything first, then call this once.
export async function saveFixtures(items: [path: string, doc: Doc][]) {
  let manifest = await readFile(MANIFEST, 'utf8')
  for (const [path, d] of items) {
    await mkdir(dirname(`harness/fixtures/${path}`), { recursive: true })
    await writeFile(`harness/fixtures/${path}`, d.raw)
    manifest = upsertManifest(manifest, [path, d.url, d.fetchedAt, d.sha, d.contentType].join('\t'))
  }
  await writeFile(MANIFEST, manifest)
}
