// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { collect, diff, excerptOk, inspect, report, unreadable, view, type Base } from './norms.ts'
import { impoJson, type Doc } from './lib.ts'

const JSON_TYPE = 'application/json; charset=ISO-8859-1'
const fx = (p: string) => readFile(`harness/fixtures/impo/${p}.json`)
const doc = (raw: Buffer, contentType = JSON_TYPE, url = 'https://www.impo.com.uy/bases/leyes/1-2000/1?json=true'): Doc => ({ url, raw, contentType, sha: 'x', fetchedAt: '2027-01-01T00:00:00Z' })
const asJson = (j: unknown) => Buffer.from(JSON.stringify(j), 'latin1')
const real = async (p: string) => view(impoJson(doc(await fx(p))))

test('real article and real whole norm give notes and text', async () => {
  const art = await real('ley-17738-2004-art71')
  assert.ok(art.notes.some(n => /agregado\/s por: Ley Nº 19\.924/.test(n)))
  assert.match(art.text, /Recursos indirectos|recursos indirectos/)
  const whole = await real('decreto-3-2026')
  assert.match(whole.text, /\S/)
})

test('an article with raw line breaks inside strings still parses', async () => {
  assert.match(impoJson(doc(await fx('ley-19355-2015-art494'))).nombreNorma, /PRESUPUESTO/)
})

test('excerpts: "[...]" skips text, and the notes count', async () => {
  const art = await real('ley-16462-1994-art149')
  assert.ok(excerptOk('Créase, a valores de 1 de enero de 1993, una tasa de $ 20 (pesos uruguayos veinte) [...] El monto de dicha tasa deberá ser actualizado cuatrimestralmente', art))
  assert.ok(!excerptOk('Créase una tasa de $ 20 [...] se actualizará cada año', art))
  const notes = await real('ley-15809-1986-art437')
  assert.ok(excerptOk('Este artículo dio nueva redacción a: Decreto Ley Nº 15.167 de 06/08/1981 artículo 83', notes))
  assert.ok(!excerptOk('Este artículo derogó a: Decreto Ley Nº 15.167', notes))
})

test('diff: same values are no change, a new note is, and derogations come first', async () => {
  const a = await real('ley-17738-2004-art71')
  assert.equal(diff(a, { notes: [...a.notes].reverse(), text: a.text }).changed, false)
  const b = diff(a, { notes: [...a.notes, 'Inciso B) derogado por: Ley Nº 20.000 de 01/01/2027 artículo 1.'], text: a.text })
  assert.deepEqual([b.changed, b.flagged, b.text, b.added.length, b.gone.length], [true, true, false, 1, 0])
  const c = diff(a, { notes: [...a.notes, 'Ver en esta norma, artículo: 72.'], text: a.text + ' nuevo' })
  assert.deepEqual([c.changed, c.flagged, c.text], [true, false, true])
  assert.equal(diff(a, { notes: a.notes.slice(1), text: a.text }).gone.length, 1)
})

test('collect: only IMPO URLs, as JSON, with their excerpts', () => {
  const urls = collect([
    { id: 'law-1', url: 'https://www.impo.com.uy/bases/leyes/1-2000', articles: [{ article: 3, url: 'https://www.impo.com.uy/bases/leyes/1-2000/3', excerpt: 'x' }] },
    { id: 'pj', url: 'https://www.poderjudicial.gub.uy/circulares/x' },
  ])
  assert.deepEqual([...urls.keys()], ['https://www.impo.com.uy/bases/leyes/1-2000?json=true', 'https://www.impo.com.uy/bases/leyes/1-2000/3?json=true'])
  assert.deepEqual(urls.get('https://www.impo.com.uy/bases/leyes/1-2000/3?json=true'), [{ norm: 'law-1', article: '3', excerpt: 'x' }])
})

test('inspect: changed, unchanged with another hash, new, missing excerpt, login page, HTTP error', async () => {
  const old = await fx('ley-17738-2004-art71'), oldView = view(impoJson(doc(old)))
  const now = JSON.parse(new TextDecoder('latin1').decode(old))
  const U = (n: string) => `https://www.impo.com.uy/bases/leyes/${n}?json=true`
  const docs: Record<string, Doc | Error> = {
    [U('1-2000/1')]: doc(asJson({ ...now, notasArticulo: now.notasArticulo + ' Derogado por: Ley Nº 1 de 01/01/2027.' })),
    [U('1-2000/2')]: doc(asJson({ ...now, extra: 'changes the bytes, not the values' })),
    [U('1-2000/3')]: doc(asJson(now)),
    [U('1-2000/4')]: doc(await readFile('harness/fixtures/impo/negative-login-decretos-9999-2026.html'), 'text/html'),
    [U('1-2000/5')]: new Error('HTTP 500'),
  }
  const base = async (url: string): Promise<Base> => url.includes('/3?') ? { path: 'impo/new.json' } : { path: 'impo/old.json', view: oldView }
  const cites = new Map(Object.keys(docs).map(u => [u, u.includes('/2?') ? [{ norm: 'n', excerpt: 'texto que ya no está en ningún lado' }] : []]))
  const r = await inspect(cites, async u => { const d = docs[u]; if (d instanceof Error) throw d; return d }, base)
  assert.deepEqual(r.changed.map(c => c.url), [U('1-2000/1')])
  assert.deepEqual(r.fresh.map(c => c.path), ['impo/new.json'])
  assert.deepEqual(r.failed.map(f => f.url), [U('1-2000/2')])
  assert.deepEqual(r.blocked.map(b => b.url), [U('1-2000/4'), U('1-2000/5')])
  assert.equal(unreadable(r), false)
  const md = report(r)
  assert.match(md, /^Normas: 1 cambios en IMPO, 1 fixtures nuevas\n\n/)
  assert.match(md, /Resaltado/)
  assert.match(md, /## Extractos que ya no aparecen/)
  assert.match(md, /## Sin acceso/)
})

test('inspect: more than half of the URLs without access is unreadable', async () => {
  const login = doc(Buffer.from('<title>Ingreso - IMPO'), 'text/html')
  const urls = new Map([['https://a.test/1', []], ['https://a.test/2', []], ['https://a.test/3', []]])
  const r = await inspect(urls, async u => u.includes('/3') ? doc(asJson({ textoArticulo: 'x' })) : login, async () => ({ path: 'impo/x.json' }))
  assert.equal(r.blocked.length, 2)
  assert.equal(unreadable(r), true)
})
