// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, courtTax, encodeState, decodeFilters, view, quantityRows, indexAt, conditions, search, nearby, words, setsAt, type Bracket } from './resolve.ts';

test('indexAt marks the UR pending until the month has its value, the BPC until the year does', () => {
  const norm = { name: 'Decreto', url: null };
  const ur = { id: 'UR', name: 'UR', yearly: false, values: [{ month: '2026-11', value: '1', norm }, { month: '2026-12', value: '2', norm }] };
  const bpc = { id: 'BPC', name: 'BPC', yearly: true, values: [{ month: '2026-01', value: '6864', norm }] };
  assert.deepEqual([indexAt(ur, '2026-12-22').cur?.value, indexAt(ur, '2026-12-22').pending], ['2', false]);
  assert.deepEqual([indexAt(ur, '2027-01-05').cur?.value, indexAt(ur, '2027-01-05').pending], ['2', true]);
  assert.equal(indexAt(bpc, '2026-12-22').pending, false);
  assert.equal(indexAt(bpc, '2027-01-05').pending, true);
});

const b = (lower: number, upper: number | null, amount: number, step?: number, stepAmount?: number): Bracket =>
  ({ from: '2026-01-01', to: '2026-12-31', status: 'sourced', lower: String(lower), upper: upper === null ? null : String(upper), amount: String(amount), step: step ? String(step) : null, step_amount: stepAmount ? String(stepAmount) : null });
const scale = [b(0, 115969, 130), b(115969, 227802, 388), b(227802, 574899, 575), b(5798630, null, 1190, 2312769, 309)];

test('resolve picks the period in force, else the last one as pending', () => {
  const ps = [{ from: '2026-09-01', to: '2026-12-31', status: 'sourced', amount: '742.00' }];
  assert.deepEqual(resolve(ps, '2026-12-22'), { cur: ps[0], pending: false });
  assert.deepEqual(resolve(ps, '2027-01-05'), { cur: ps[0], pending: true });
  assert.equal(resolve(ps, '2026-01-01').cur, undefined);
});

test('courtTax finds the bracket, upper bound inclusive', () => {
  assert.deepEqual(courtTax(scale, 300000), { index: 2, amount: 575 });
  assert.deepEqual(courtTax(scale, 115969), { index: 0, amount: 130 });
  assert.equal(courtTax(scale, 0), null);
});

test('courtTax adds each started step above the top bracket', () => {
  assert.equal(courtTax(scale, 5798631)?.amount, 1190 + 309);
  assert.equal(courtTax(scale, 5798630 + 2312769 + 1)?.amount, 1190 + 2 * 309);
});

test('view computes the court tax only when the amount is given', () => {
  const line = { label: 'Impuesto judicial', kind: 'scale', levy: 'court-tax', periods: [{ from: '2026-01-01', to: '2026-12-31', status: 'sourced' }] };
  const s = { brackets: { 'court-tax': scale }, quantities: {} };
  assert.equal(view(line, s, '2026-12-22').main, 'Según el monto');
  assert.equal(view(line, s, '2026-12-22', 300000).row, 2);
});

test('encodeState and decodeFilters round-trip the view through the URL', () => {
  const s = encodeState({ profile: 'lawyers', q: 'poder', filters: { cat: ['judicial', 'notarial'], agency: [], stamp: ['a b'] } });
  assert.equal(s, 'perfil=lawyers&q=poder&cat=judicial,notarial&stamp=a+b');
  assert.deepEqual(decodeFilters(new URLSearchParams(s)), { cat: ['judicial', 'notarial'], agency: [], stamp: ['a b'] });
  assert.equal(encodeState({ profile: '', q: '', filters: {} }), 'perfil=');
});

test('quantityRows adds the procedure quantity missing from the official table', () => {
  const q = (quantity: string, amount: string) => ({ from: '2026-07-01', to: '2026-12-31', quantity, amount });
  const rows = quantityRows([q('3.00', '1095.00'), q('6.00', '2191.00')], '2026-12-22', { quantity: '4.00', amount: '1460.00' });
  assert.deepEqual(rows.map(r => r.quantity), ['3.00', '4.00', '6.00']);
});

test('conditions list courts, minimum, exemptions and the condition note, in that order', () => {
  const l = { label: 'x', kind: 'amount', periods: [], courts: ['supreme-court', 'appeals-court', 'first-instance-court'], minimum: true as const,
    exemptions: [{ scope: 'Escribanos', pending: true, from: '2026-01-01', to: null }, { scope: 'Vencida', pending: false, from: '2020-01-01', to: '2020-12-31' }], condition: 'No se tributa dos veces' };
  assert.deepEqual(conditions(l, '2026-12-25'), [
    { text: 'En Suprema Corte, Tribunales de Apelaciones y Juzgados Letrados' },
    { text: 'Es el mínimo del arancel: el profesional puede cobrar más' },
    { text: 'Exentos: Escribanos', pending: true },
    { text: 'No se tributa dos veces' },
  ]);
  assert.deepEqual(conditions({ label: 'x', kind: 'amount', periods: [] }, '2026-12-25'), []);
});

test('only a sourced amount shows as in force: unconfirmed, proposed or no status is always pending', () => {
  const s = { brackets: {}, quantities: {} };
  for (const status of ['unconfirmed', 'proposed', undefined, 'verified']) {
    const ps = [{ from: '2026-01-01', to: '2026-12-31', status, amount: '270.00' }];
    assert.equal(resolve(ps, '2026-06-01').pending, true, String(status));
    assert.equal(view({ label: 'x', kind: 'amount', periods: ps }, s, '2026-06-01').pending, true, String(status));
  }
  const sourced = [{ from: '2026-01-01', to: '2026-12-31', status: 'sourced', amount: '270.00' }];
  assert.equal(resolve(sourced, '2026-12-31').pending, false, 'the last day is still in force');
  assert.equal(resolve(sourced, '2027-01-01').pending, true, 'the day after is pending');
});

test('a levy not confirmed for the procedure is pending even when its amount is sourced', () => {
  const periods = [{ from: '2026-01-01', to: null, status: 'sourced', amount: '270.00' }];
  const s = { brackets: {}, quantities: {} };
  assert.equal(view({ label: 'x', kind: 'amount', periods }, s, '2026-12-25').pending, false);
  assert.equal(view({ label: 'x', kind: 'amount', periods, unconfirmed: true }, s, '2026-12-25').pending, true);
});

test('search ranks name and alias hits before matches elsewhere, and suggests by any word', () => {
  const ps = [{ id: 'a', title: 'certificado carta poder', key: 'certificado carta poder caja notarial' },
    { id: 'b', title: 'medidas cautelares', key: 'medidas cautelares poder judicial' },
    { id: 'c', title: 'demandas letradas divorcio juicio', key: 'demandas letradas divorcio juicio poder judicial' }];
  assert.deepEqual(search(ps, words('Poder')).map(p => p.id), ['a', 'b', 'c']);
  assert.deepEqual(search(ps, words('judicial')).map(p => p.id), ['b', 'c']);
  assert.deepEqual(search(ps, words('divorcio')).map(p => p.id), ['c']);
  assert.deepEqual(nearby(ps, words('divorcio express')).map(p => p.id), ['c']);
});

test('the norms that set the amount are the ones in force on the date, else the last known', () => {
  const n = (name: string) => ({ name, url: null });
  const sets = [{ from: '2026-01-01', to: '2026-12-31', norm: n('DO 2026') }, { from: '2027-01-01', to: '2027-12-31', norm: n('DO 2027') }];
  assert.deepEqual(setsAt(sets, '2026-12-25').map(s => s.name), ['DO 2026']);
  assert.deepEqual(setsAt(sets, '2027-03-01').map(s => s.name), ['DO 2027']);
  assert.deepEqual(setsAt(sets.slice(0, 1), '2027-01-05').map(s => s.name), ['DO 2026']);
});
