// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { decode, get, impoJson, upsertManifest, type Doc } from './lib.ts'

const fake = (...answers: (number | Error)[]) => {
  const calls: string[] = []
  const f = (async (url: string) => {
    calls.push(url)
    const a = answers.shift()!
    if (a instanceof Error) throw a
    return new Response('ok', { status: a, headers: { 'content-type': 'text/plain; charset=utf-8' } })
  }) as typeof fetch
  return { f, calls }
}
const fast = { sleep: async () => {}, gap: 0 }

test('get retries network errors, 5xx and 429, then returns the body with its hash', async () => {
  const { f, calls } = fake(new Error('reset'), 503, 429, 200)
  const d = await get('https://a.test/x', { ...fast, fetch: f })
  assert.equal(calls.length, 4)
  assert.equal(decode(d), 'ok')
  assert.equal(d.sha, '2689367b205c16ce32ed4200942b8b8b1e262dfc70d9bc9fbc77c49699a4f1df')
})

test('get gives up after 3 retries, and never retries a 4xx', async () => {
  await assert.rejects(get('https://a.test/x', { ...fast, fetch: fake(500, 500, 500, 500).f }), /HTTP 500/)
  const { f, calls } = fake(404)
  await assert.rejects(get('https://a.test/x', { ...fast, fetch: f }), /HTTP 404/)
  assert.equal(calls.length, 1)
})

test('get waits between requests to the same host', async () => {
  const waits: number[] = []
  const f = fake(200, 200).f
  await get('https://b.test/1', { fetch: f, sleep: async (ms) => { waits.push(ms) } })
  await get('https://b.test/2', { fetch: f, sleep: async (ms) => { waits.push(ms) } })
  assert.ok(waits.length === 1 && waits[0] > 900, String(waits))
})

const doc = (raw: Buffer, contentType: string): Doc => ({ url: 'u', raw, contentType, sha: '', fetchedAt: '' })

test('impoJson accepts a real decree and rejects the login page served with 200', async () => {
  const json = await readFile('harness/fixtures/impo/decreto-299-2026.json')
  assert.match(impoJson(doc(json, 'application/json; charset=ISO-8859-1')).nombreNorma, /FIJACION DE UR/)
  const login = await readFile('harness/fixtures/impo/negative-login-decretos-9999-2026.html')
  assert.equal(impoJson(doc(login, 'text/html; charset=ISO-8859-1')), null)
  assert.equal(impoJson(doc(Buffer.from('<html>'), 'application/json')), null)
})

test('decode follows the declared charset', () => {
  assert.equal(decode(doc(Buffer.from([0x41, 0xf1, 0x6f]), 'text/html; charset=ISO-8859-1')), 'Año')
  assert.equal(decode(doc(Buffer.from('Año'), 'text/html')), 'Año')
})

test('the manifest keeps one line per fixture on reruns', () => {
  const a = 'impo/x.json\tu\t2026-01-01T00:00:00Z\taaa\tjson\n'
  const once = upsertManifest(a, 'impo/y.json\tu\t2026-02-01T00:00:00Z\tbbb\tjson')
  assert.equal(upsertManifest(once, 'impo/y.json\tu\t2026-03-01T00:00:00Z\tbbb\tjson').split('\n').filter(Boolean).length, 2)
})
