// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

export type Period = { from: string; to: string | null; status?: string; amount?: string | null; rate?: string; minimum?: string | null; maximum?: string | null; base?: string };
export type Bracket = Period & { lower: string; upper: string | null; amount: string; step: string | null; step_amount: string | null };
export type QtyAmount = Period & { quantity: string; amount: string };
export type Line = { label: string; kind: string; levy?: string; agency?: string; quantity?: string; exempt?: string; periods: Period[];
  condition?: string; scope?: string; unconfirmed?: true; minimum?: true; exemptions?: { scope: string; pending: boolean; from: string; to: string | null }[]; courts?: string[] };
export type Gap = { description: string; reason: 'no_source' | 'not_modeled' };
export type NormLink = { name: string; url: string | null };
export type Legal = { name: string; agency: string; creates: NormLink; sets: { from: string; to: string | null; norm: NormLink }[] };
export type IndexValue = { month: string; value: string; norm: NormLink };
export type Series = { id: string; name: string; yearly: boolean; values: IndexValue[] };

// The index in force this month (UR) or year (BPC); pending when that one isn't published yet.
export function indexAt(s: Series, d: string) {
  const m = d.slice(0, 7), cur = s.values.filter(v => v.month <= m).at(-1);
  return { cur, pending: !cur || (s.yearly ? cur.month.slice(0, 4) !== m.slice(0, 4) : cur.month !== m) };
}
export const monthName = (ym: string) => `${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'][Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

export type Scales = { brackets: Record<string, Bracket[]>; quantities: Record<string, QtyAmount[]> };

export const today = () => new Date().toLocaleDateString('sv');
const inForce = (p: Period, d: string) => p.from <= d && (!p.to || p.to >= d);

// D-019: the period in force today; if none, the last known one, marked pending.
export function resolve<T extends Period>(ps: T[], d: string) {
  const cur = ps.find(p => inForce(p, d));
  if (cur) return { cur, pending: cur.status !== 'verified' };
  return { cur: ps.filter(p => p.from <= d).at(-1), pending: true };
}

const num = (s: string | number, max = 2) => Number(s).toLocaleString('es-UY', { maximumFractionDigits: max });
export const money = (s: string | number) => '$\u00a0' + num(s);
export const pct = (s: string) => num(Number(s) * 100, 3) + ' %';
export const ur = (q: string) => num(q) + ' UR';
export const date = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '';
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const fold =(s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/(\d)\.(?=\d)/g, '$1');
export const parseAmount = (s: string) => Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || 0;

export const FILTERS = ['cat', 'agency', 'stamp'];
export type ViewState = { profile: string; q: string; filters: Record<string, string[]> };
export const encodeState = (s: ViewState) => {
  const u = new URLSearchParams({ perfil: s.profile });
  if (s.q) u.set('q', s.q);
  for (const [k, v] of Object.entries(s.filters)) if (v.length) u.set(k, v.join(','));
  return u.toString().replace(/%2C/g, ',');
};
export const decodeFilters = (u: URLSearchParams) => Object.fromEntries(FILTERS.map(k => [k, u.get(k)?.split(',').filter(Boolean) ?? []]));

export const bracketsAt = (bs: Bracket[] = [], d: string) => {
  const from = resolve(bs, d).cur?.from;
  return bs.filter(b => b.from === from).sort((a, b) => Number(a.lower) - Number(b.lower));
};
export const quantitiesAt = (qs: QtyAmount[] = [], d: string) => {
  const from = resolve(qs, d).cur?.from;
  return qs.filter(q => q.from === from).sort((a, b) => Number(a.quantity) - Number(b.quantity));
};

export function courtTax(bs: Bracket[], x: number) {
  const i = bs.findIndex(b => x > Number(b.lower) && (!b.upper || x <= Number(b.upper)));
  if (i < 0) return null;
  const b = bs[i];
  const extra = b.step ? Math.ceil((x - Number(b.lower)) / Number(b.step)) * Number(b.step_amount) : 0;
  return { index: i, amount: Number(b.amount) + extra };
}

export type View = { main: string; sub?: string; muted?: boolean; pending?: boolean; scale?: string; row?: number; qty?: { quantity: string; amount: string } };

// The UR table, with the procedure's own quantity added when the official table lacks it.
export function quantityRows(qs: QtyAmount[] = [], d: string, own?: View['qty']) {
  const rows: { quantity: string; amount: string }[] = quantitiesAt(qs, d);
  if (own && !rows.some(q => Number(q.quantity) === Number(own.quantity))) rows.push(own);
  return rows.sort((a, b) => Number(a.quantity) - Number(b.quantity));
}

export function view(l: Line, s: Scales, d: string, asunto = 0): View {
  if (l.kind === 'exemption') return { main: 'Exento', sub: l.exempt, muted: true };
  const r = resolve(l.periods, d), cur = r.cur, pending = r.pending || !!l.unconfirmed;
  if (!cur) return { main: '—', muted: true };
  if (l.kind === 'scale') {
    const bs = bracketsAt(s.brackets[l.levy!], d);
    const hit = asunto ? courtTax(bs, asunto) : null;
    return hit ? { main: money(hit.amount), sub: 'según el monto del asunto', pending, scale: l.levy, row: hit.index }
      : { main: 'Según el monto', pending, scale: l.levy };
  }
  if (l.kind === 'rate') {
    const sub = [typeof cur.base === 'string' && `base: ${cur.base}`, cur.minimum && `mín.\u00a0${money(cur.minimum)}`, cur.maximum && `máx.\u00a0${money(cur.maximum)}`].filter(Boolean).join(' · ');
    return { main: pct(cur.rate!), sub: sub || undefined, pending };
  }
  if (l.kind === 'quantity') return { main: money(cur.amount!), sub: ur(l.quantity!), pending, scale: l.levy, qty: { quantity: l.quantity!, amount: cur.amount! } };
  return { main: money(cur.amount!), pending };
}

const COURT: Record<string, string> = { 'supreme-court': 'Suprema Corte', 'appeals-court': 'Tribunales de Apelaciones', 'first-instance-court': 'Juzgados Letrados', 'peace-court': 'Juzgados de Paz' };
const list = (xs: string[]) => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0];

// What changes whether or how much is paid; shown under the amount.
export const conditions = (l: Line, d: string): { text: string; pending?: boolean }[] => [
  l.courts && { text: `En ${list(l.courts.map(c => COURT[c]))}` },
  l.minimum && { text: 'Es el mínimo del arancel: el profesional puede cobrar más' },
  ...(l.exemptions ?? []).filter(e => inForce(e, d)).map(e => ({ text: `Exentos: ${e.scope}`, pending: e.pending })),
  l.condition && { text: l.condition },
].filter((c): c is { text: string; pending?: boolean } => !!c);

export const GAP_REASON: Record<Gap['reason'], string> = { no_source: 'sin fuente oficial', not_modeled: 'todavía no cargado' };

// Search: every word must be somewhere; hits in the name or its aliases rank first.
export const words = (q: string) => fold(q).split(/\s+/).filter(Boolean);
export function search<T extends { title: string; key: string }>(ps: T[], ws: string[]) {
  const rank = (p: T) => ws.every(w => p.title.includes(w)) ? 0 : 1;
  return ps.filter(p => ws.every(w => p.key.includes(w))).map(p => [rank(p), p] as const).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
}
// With no hits: procedures whose name shares any word, for "¿Quisiste decir…?".
export const nearby = <T extends { title: string }>(ps: T[], ws: string[], n = 5) =>
  ps.filter(p => ws.some(w => w.length > 3 && p.title.includes(w))).slice(0, n);

// The norms that set the value in force on d; before the new ones arrive, the last ones known.
export function setsAt(sets: Legal['sets'], d: string) {
  const now = sets.filter(s => inForce(s, d));
  const last = sets.filter(s => s.from <= d).map(s => s.from).sort().at(-1);
  return [...new Map((now.length ? now : sets.filter(s => s.from === last)).map(s => [s.norm.name, s.norm])).values()];
}
