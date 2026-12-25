// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import pg from 'pg'
import { type Data, type Doc, LoadError, load, readData } from './load.ts'

const data = await readData('data')
const db = new pg.Client()
before(() => db.connect())
after(() => db.end())

async function loadAndRollback(d: Data) {
  await db.query('begin')
  try {
    await load(db, d)
  } finally {
    await db.query('rollback')
  }
}

const withAmount = (extra: Doc): Data => ({ ...data, amounts: [...data.amounts, { ...data.amounts[0], where: 'test', ...extra }] })

test('data/ loads', () => loadAndRollback(data))

test('overlapping validity periods are rejected', () =>
  assert.rejects(loadAndRollback(withAmount({ from: '2026-08-01', to: '2026-09-15' })), /exclusion constraint/))

test('verified without a source norm is rejected', () =>
  assert.rejects(loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', source_norm: undefined })), /check constraint/))

test('unconfirmed without a source norm loads', () =>
  loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', source_norm: undefined, status: 'unconfirmed' })))

test('unknown keys in data/ are rejected', () =>
  assert.rejects(loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', amout: '1' })), /column "amout"/))

const withBrackets = (rows: Doc[]): Data => ({
  ...data,
  brackets: [
    { levy: 'court-fee', from: '2026-01-01', to: '2026-12-31', status: 'unconfirmed', evidence: { url: 'https://example.org' }, rows, where: 'test' },
  ],
})

test('brackets load, the last one open-ended', () =>
  loadAndRollback(withBrackets([{ lower: '0', upper: '100', amount: '10' }, { lower: '100', amount: '20' }])))

test('an open-ended last bracket can grow by steps', () =>
  loadAndRollback(withBrackets([{ lower: '0', upper: '100', amount: '10' }, { lower: '100', amount: '20', step: '50', step_amount: '5' }])))

test('a step on a closed bracket, or a step without its amount, is rejected', async () => {
  await assert.rejects(loadAndRollback(withBrackets([{ lower: '0', upper: '100', amount: '10', step: '50', step_amount: '5' }])), /check constraint/)
  await assert.rejects(loadAndRollback(withBrackets([{ lower: '0', amount: '10', step: '50' }])), /check constraint/)
})

test('overlapping brackets in the same period are rejected', () =>
  assert.rejects(
    loadAndRollback(withBrackets([{ lower: '0', upper: '100', amount: '10' }, { lower: '50', upper: '200', amount: '20' }])),
    /exclusion constraint/,
  ))

const withIndices = (...indices: Doc[]): Data => ({ ...data, indices })
const ur = { series: 'UR', effective_month: '2026-06', value: '1921.36', norm: 'law-16462' }

test('an index loads with its norm', () => loadAndRollback(withIndices(ur)))

test('an index without a norm is rejected', () =>
  assert.rejects(loadAndRollback(withIndices({ ...ur, norm: undefined })), /null value in column "norm_id"/))

test('the same series and month twice is rejected', () =>
  assert.rejects(loadAndRollback(withIndices(ur, { ...ur, value: '1922.68' })), /duplicate key/))

test('a reference month not before its effective month is rejected (the UR trap)', () =>
  assert.rejects(loadAndRollback(withIndices({ ...ur, reference_month: '2026-06' })), /economic_index_check/))

test('procedures take their sheet from the file name and their order from the file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'data-'))
  try {
    await cp('data', dir, { recursive: true })
    await mkdir(join(dir, 'procedures'), { recursive: true })
    const sheet = '- id: a\n  name: A\n  items:\n    - { heading: court-fee, levy: court-fee }\n    - { heading: court-tax, levy: court-tax, note: Ídem, note_kind: scope }\n- id: b\n  name: B\n  items:\n    - { heading: vicesima, levy: vicesima }\n'
    await writeFile(join(dir, 'procedures', 'lawyers.yaml'), sheet)
    await db.query('begin')
    await load(db, await readData(dir))
    const { rows } = await db.query(
      `select p.id, p.sheet, p.position, i.position as item, i.levy_id, i.note
       from procedure p join procedure_item i on i.procedure_id = p.id where p.sheet = 'lawyers'
       order by p.position, i.position`,
    )
    assert.deepEqual(
      rows.map((r) => [r.id, r.sheet, r.position, r.item, r.levy_id, r.note]),
      [
        ['a', 'lawyers', 1, 1, 'court-fee', null],
        ['a', 'lawyers', 1, 2, 'court-tax', 'Ídem'],
        ['b', 'lawyers', 2, 1, 'vicesima', null],
      ],
    )
  } finally {
    await db.query('rollback')
    await rm(dir, { recursive: true })
  }
})

const withProcedure = (procedure: object): Data => ({ ...data, procedures: [{ id: 'p', name: 'P', position: '1', where: 'test', ...procedure }] })

test('an item with neither levy nor note is rejected', () =>
  assert.rejects(loadAndRollback(withProcedure({ sheet: 'public', items: [{ heading: 'stamp' }] })), /check constraint/))

test('a sheet file name outside the 4 sheets is rejected', () =>
  assert.rejects(loadAndRollback(withProcedure({ sheet: 'abogados', items: [] })), /check constraint/))

test("a cell in a column its sheet doesn't have is rejected", () =>
  assert.rejects(
    loadAndRollback(withProcedure({ sheet: 'public', items: [{ heading: 'vicesima', levy: 'vicesima' }] })),
    /foreign key constraint "procedure_item_sheet_heading_fkey"/,
  ))

test("a levy in another levy's column is rejected, but any levy fits the stamp column", async () => {
  await assert.rejects(loadAndRollback(withProcedure({ sheet: 'notaries', items: [{ heading: 'montepio', levy: 'court-fee' }] })), /does not go in column montepio/)
  await loadAndRollback(withProcedure({ sheet: 'notaries', items: [{ heading: 'stamp', levy: 'notarial-montepio' }] }))
})

test('an added row before a printed row on the same sheet is rejected', () =>
  assert.rejects(
    loadAndRollback({
      ...data,
      procedures: [
        { id: 'x', name: 'Agregado', sheet: 'public', position: '1', origin: 'added', where: 'test' },
        { id: 'y', name: 'Impreso', sheet: 'public', position: '2', where: 'test' },
      ],
    }),
    /added row "Agregado" comes before printed rows/,
  ))

const payment = { levy: 'court-fee', from: '2026-09-01', to: '2026-12-31', status: 'unconfirmed', evidence: { url: 'https://example.org' }, where: 'test' }

test('payment periods by scope load, and overlap only across different scopes', () =>
  loadAndRollback({
    ...data,
    payments: [
      { ...payment, scope: 'Montevideo', method: 'electronic' },
      { ...payment, scope: 'Interior', method: 'mixed' },
      { ...payment, from: '2027-01-01', to: undefined, method: 'electronic' },
    ],
  }))

test('overlapping payment periods in the same scope are rejected', () =>
  assert.rejects(
    loadAndRollback({ ...data, payments: [{ ...payment, method: 'mixed' }, { ...payment, from: '2026-12-01', method: 'electronic' }] }),
    /exclusion constraint/,
  ))

const exemption = { id: 'e', levy: 'court-fee', scope: 'Amparo', norm: 'law-16462', article: '149', from: '2026-01-01', status: 'unconfirmed', evidence: { url: 'https://example.org' } }

test('an exemption cites a loaded article, and a sheet cell can point to it', () =>
  loadAndRollback({
    ...data,
    exemptions: [exemption],
    procedures: [{ id: 'p', name: 'Amparo', sheet: 'lawyers', position: '1', where: 'test', items: [{ heading: 'court-fee', exemption: 'e' }] }],
  }))

test('an exemption citing an article that is not loaded is rejected', () =>
  assert.rejects(loadAndRollback({ ...data, exemptions: [{ ...exemption, article: '999' }] }), /foreign key/))

const withRate = (extra: Doc): Data => ({
  ...data,
  rates: [{ levy: 'court-fee', from: '2026-01-01', rate: '0.05', base: 'honorario', status: 'unconfirmed', evidence: { url: 'https://example.org' }, where: 'test', ...extra }],
})

test('a rate with a minimum as a factor of an index loads', () =>
  loadAndRollback(withRate({ minimum_factor: '0.15', minimum_series: 'BPC' })))

test('a rate minimum factor without its index, or with a fixed minimum too, is rejected', async () => {
  await assert.rejects(loadAndRollback(withRate({ minimum_factor: '0.15' })), /check constraint/)
  await assert.rejects(loadAndRollback(withRate({ minimum_factor: '0.15', minimum_series: 'BPC', minimum_amount: '1030' })), /check constraint/)
})

test('keys in data/ cannot inject SQL', () =>
  assert.rejects(loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', 'id) select 1 --': '1' })), /column "id\) select 1 --"/))

test('evidence without an http(s) url is rejected', () =>
  assert.rejects(loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', evidence: { url: 'javascript:alert(1)' } })), /domain evidence/))

test('a norm without an http(s) url is rejected', () =>
  assert.rejects(loadAndRollback({ ...data, norms: [...data.norms, { ...data.norms[0], id: 'test', url: 'data:text/html,x' }] }), /domain web_url/))

const withAgent = (extra: Doc): Data => ({
  ...data,
  salesAgents: [...data.salesAgents, { id: 'test-agent', agency: 'cjppu', name: 'Test', address: 'Calle 1', locality: 'Montevideo', department: 'Montevideo', evidence: { url: 'https://example.org' }, where: 'test', ...extra }],
})

test('a sales agent located outside Uruguay is rejected', () =>
  assert.rejects(loadAndRollback(withAgent({ location: { latitude: '-12.0', longitude: '-77.0', source: 'nominatim', precision: 'exact' } })), /check constraint/))

test('a sales agent location without its source is rejected', () =>
  assert.rejects(loadAndRollback(withAgent({ location: { latitude: '-34.9', longitude: '-56.2' } })), /check constraint/))

const withItem = (extra: Doc, at = 0, d = data): Data => ({
  ...d,
  procedures: d.procedures.map((p, i) => i === at ? { ...p, items: [{ ...(p.items as Doc[])[0], ...extra }, ...(p.items as Doc[]).slice(1)] } : p),
})

test('typed cell fields load', () =>
  loadAndRollback(withItem({ applies: 'unconfirmed', amount_role: 'minimum', printed_amount: '170', review: ['R1', 'R12'], note: 'x', note_kind: 'condition', exemptions: ['exemption-notaries-cjppu-general-filing'] })))

test('a note without its kind, or a kind without a note, is rejected', async () => {
  await assert.rejects(loadAndRollback(withItem({ note: 'x' })), /check constraint/)
  await assert.rejects(loadAndRollback(withItem({ note_kind: 'scope' })), /check constraint/)
})

test('a cell without a levy or an exemption is rejected', () =>
  assert.rejects(loadAndRollback(withItem({ levy: undefined, note: 'x', note_kind: 'scope' })), /check constraint/))

test('a review that is not a finding id is rejected', () =>
  assert.rejects(loadAndRollback(withItem({ review: ['R1', 'see docs'] })), /check constraint/))

test('a cell exemption must exist', () =>
  assert.rejects(loadAndRollback(withItem({ exemptions: ['nope'] })), /foreign key/))

test('a note repeated in three cells is rejected', () =>
  assert.rejects(loadAndRollback([0, 1, 2].reduce((d, at) => withItem({ note: 'same', note_kind: 'scope' }, at, d), data)), /repeats 3 times/))

test('a gap needs a known reason', async () => {
  const withGap = (gap: Doc): Data => ({ ...data, procedures: data.procedures.map((p, i) => i ? p : { ...p, gaps: [gap] }) })
  await loadAndRollback(withGap({ reason: 'not_modeled', description: 'x' }))
  await assert.rejects(loadAndRollback(withGap({ reason: 'later', description: 'x' })), /check constraint/)
})

test('an exemption without an article loads only unconfirmed', async () => {
  const exemption = data.exemptions.find((e) => e.status === 'verified')!
  const withExemption = (extra: Doc): Data => ({ ...data, exemptions: [...data.exemptions, { ...exemption, id: 'test', norm: undefined, article: undefined, ...extra }] })
  await assert.rejects(loadAndRollback(withExemption({})), /check constraint/)
  await loadAndRollback(withExemption({ status: 'unconfirmed' }))
})

test('an unknown court is rejected', () =>
  assert.rejects(loadAndRollback({ ...data, levies: data.levies.map((l, i) => i ? l : { ...l, courts: ['family-court'] }) }), /check constraint/))

test('a procedure description must be 20 to 400 characters', () =>
  assert.rejects(loadAndRollback({ ...data, procedures: data.procedures.map((p, i) => i ? p : { ...p, description: 'corta' }) }), /check constraint/))

test('a rejected row comes back as a LoadError with its place, constraint and column', async () => {
  const err = await loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', amount: '-1' })).catch((e) => e)
  assert.ok(err instanceof LoadError)
  assert.match(err.where, /^amounts\/.+\.yaml #1$|^test$/)
  assert.match(err.constraint ?? '', /levy_amount_amount_check/)
})

test('a YAML that is not a list of mappings is rejected before Postgres', () =>
  assert.rejects(loadAndRollback({ ...data, procedures: data.procedures.map((p, i) => i ? p : { ...p, items: 'x' }) }), /expected a list/))
