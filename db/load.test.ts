// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import pg from 'pg'
import { type Data, load, readData } from './load.ts'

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

const withAmount = (extra: object): Data => ({ ...data, amounts: [...data.amounts, { ...data.amounts[0], where: 'test', ...extra }] })

test('data/ loads', () => loadAndRollback(data))

test('overlapping validity periods are rejected', () =>
  assert.rejects(loadAndRollback(withAmount({ from: '2026-08-01', to: '2026-09-15' })), /exclusion constraint/))

test('verified without a source norm is rejected', () =>
  assert.rejects(loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', source_norm: undefined })), /check constraint/))

test('unconfirmed without a source norm loads', () =>
  loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', source_norm: undefined, status: 'unconfirmed' })))

test('unknown keys in data/ are rejected', () =>
  assert.rejects(loadAndRollback(withAmount({ from: '2030-01-01', to: '2030-04-30', amout: '1' })), /column "amout"/))
