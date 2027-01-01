// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { checkDoc, fetchUrl, fixturePath } from './fixture.ts'
import type { Doc } from './lib.ts'

test('IMPO norms are fetched as JSON', () => {
  assert.equal(fetchUrl('https://www.impo.com.uy/bases/leyes/17707-2003/21'), 'https://www.impo.com.uy/bases/leyes/17707-2003/21?json=true')
  assert.equal(fetchUrl('https://www.impo.com.uy/bases/decretos/3-2026?json=true'), 'https://www.impo.com.uy/bases/decretos/3-2026?json=true')
  assert.equal(fetchUrl('https://www.impo.com.uy/bases/decretos/299-2026?json=TRUE'), 'https://www.impo.com.uy/bases/decretos/299-2026?json=true')
  assert.equal(fetchUrl('https://www.impo.com.uy/valores'), 'https://www.impo.com.uy/valores')
})

test('default paths follow the repo naming', () => {
  assert.equal(fixturePath('https://www.impo.com.uy/bases/leyes/17738-2004/71?json=true'), 'impo/ley-17738-2004-art71.json')
  assert.equal(fixturePath('https://www.impo.com.uy/bases/decretos/139-2026?json=true'), 'impo/decreto-139-2026.json')
  assert.equal(fixturePath('https://www.impo.com.uy/bases/decretos-ley/15167-1981/83?json=true'), 'impo/decreto-ley-15167-1981-art83.json')
  assert.equal(fixturePath('https://www.poderjudicial.gub.uy/sites/default/files/2026-12/146-2026.pdf'), 'poder-judicial/146-2026.pdf')
  assert.equal(fixturePath('https://medios.presidencia.gub.uy/legal/2026/decretos/07/mef_412.pdf'), 'presidencia/2026-07-mef_412.pdf')
  assert.equal(fixturePath('https://www.cjppu.org.uy/download.php?m=timgrs&i=102', 'cjppu/x.pdf'), 'cjppu/x.pdf')
  assert.equal(fixturePath('https://www.gub.uy/tramites/inscripcion-nacimiento'), 'gub-uy/tramite-inscripcion-nacimiento.html')
})

test('private sources, the Diario Oficial and nameless URLs are refused', () => {
  assert.throws(() => fixturePath('https://www.aeu.org.uy/Herramientas/Valores-de-los-timbres-uc1012'), /not an official source/)
  assert.throws(() => fixturePath('https://www.gub.uy/noticias/algo'), /not an official source/)
  assert.throws(() => fixturePath('https://www.impo.com.uy/diariooficial/2026/11/20/avisos.pdf'), /personal data/)
  assert.throws(() => fixturePath('https://www.cjppu.org.uy/download.php?m=timgrs&i=102'), /no default name/)
  assert.throws(() => fixturePath('https://www.cjppu.org.uy/download.php?m=timgrs&i=102', 'impo/x.pdf'), /must be cjppu/)
})

const doc = (raw: Buffer, contentType: string): Doc => ({ url: 'u', raw, contentType, sha: '', fetchedAt: '' })

test('the bytes must be what the path promises', async () => {
  const login = await readFile('harness/fixtures/impo/negative-login-decretos-9999-2026.html')
  assert.throws(() => checkDoc(doc(login, 'text/html; charset=ISO-8859-1'), 'impo/decreto-9999-2026.json'), /no access/)
  assert.throws(() => checkDoc(doc(login, 'text/html; charset=ISO-8859-1'), 'impo/x.html'), /login page/)
  assert.throws(() => checkDoc(doc(Buffer.from('<html>'), 'text/html'), 'poder-judicial/1-2026.pdf'), /not a PDF/)
  const pdf = await readFile('harness/fixtures/poder-judicial/146-2026.pdf')
  assert.doesNotThrow(() => checkDoc(doc(pdf, 'application/pdf'), 'poder-judicial/146-2026.pdf'))
  const json = await readFile('harness/fixtures/impo/decreto-3-2026.json')
  assert.doesNotThrow(() => checkDoc(doc(json, 'application/json; charset=ISO-8859-1'), 'impo/decreto-3-2026.json'))
})
