// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

export const TODAY = new Date().toISOString().slice(0, 10);

export const SHEETS = { lawyers: 'Abogados', notaries: 'Escribanos', public: 'Público en general' };
export const SECTIONS = {
  summary: 'Resumen', detail: 'Detalle por acto procesal',
  acts: 'Actos', registry: 'Registrales', professional: 'Profesionales', judicial: 'Judiciales',
};
export const STATUS = { verified: 'verificado', unconfirmed: 'a confirmar', proposed: 'propuesto' };
export const NATURE = { tax: 'Impuesto', fee: 'Tasa', social_security_contribution: 'Prestación de seguridad social' };
export const METHOD = { physical_stamp: 'Timbre físico', electronic: 'Pago electrónico', mixed: 'Físico o electrónico' };

export async function load() {
  let res = await fetch('data.json').catch(() => null);
  if (!res?.ok) res = await fetch('../../out/data.json');
  const data = await res.json();
  const levies = new Map(data.levies.map(l => [l.id, l]));
  const exemptions = new Map(data.levies.flatMap(l => l.exemptions).map(e => [e.id, e]));
  return { data, levies, exemptions };
}

const inForce = (p, d) => p.from <= d && (!p.to || p.to >= d);
export const pick = (periods = [], d = TODAY) => ({
  cur: periods.find(p => inForce(p, d)),
  next: periods.find(p => p.from > d),
});

export const money = s => '$ ' + Number(s).toLocaleString('es-UY', { maximumFractionDigits: 2 });
export const pct = s => (Number(s) * 100).toLocaleString('es-UY', { maximumFractionDigits: 3 }) + ' %';
export const date = iso => iso ? iso.split('-').reverse().join('/') : 'sin vencimiento';
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const thousands = n => Number(n).toLocaleString('es-UY');
export function normLabel(id) {
  let m;
  if ((m = /^decree-law-(\d+)$/.exec(id))) return `Decreto-ley ${thousands(m[1])}`;
  if ((m = /^law-(\d+)$/.exec(id))) return `Ley ${thousands(m[1])}`;
  if ((m = /^decree-(\d+)-(\d{4})$/.exec(id))) return `Decreto ${m[1]}/${m[2].slice(1)}`;
  if ((m = /^pj-circular-(\d+)-(\d{4})$/.exec(id))) return `Circular ${m[1]}/${m[2]}`;
  if ((m = /^diario-oficial-(\d+)$/.exec(id))) return `Diario Oficial ${thousands(m[1])}`;
  return id ?? 'sin fuente';
}

export function sourceOf(p) {
  const s = p.source;
  if (s && typeof s === 'object') return { label: s.title ?? normLabel(s.id), url: s.url ?? p.evidence?.url };
  return { label: s ? normLabel(s) : 'sin fuente oficial', url: p.evidence?.url };
}

// One cell → what to print. Shapes come from db/sheets.sql.
export function cell(c, ctx, d = TODAY) {
  if (c.kind === 'exemption') {
    const e = ctx.exemptions.get(c.exemption);
    return { main: 'Exento', sub: e && `${normLabel(e.norm)} art. ${e.article}`, title: e?.scope, status: e?.status };
  }
  if (c.kind === 'note') return { main: c.note, note: true };
  const { cur, next } = pick(c.periods, d);
  if (!cur) return { main: '—', status: 'missing' };
  const after = next && (next.amount ?? next.rate) && { from: next.from, value: next.amount ? money(next.amount) : pct(next.rate) };
  const base = { status: cur.status, computed: cur.computed, next: after, sub: c.note };
  if (c.kind === 'scale') return { ...base, main: 'Según escala', scale: c.levy };
  if (c.kind === 'rate') return { ...base, main: money(cur.amount), sub: `${pct(cur.rate)}, mínimo ${money(cur.minimum)}` };
  if (c.kind === 'quantity') return { ...base, main: money(cur.amount), sub: `${Number(c.quantity).toLocaleString('es-UY')} UR` + (c.note ? ` · ${c.note}` : '') };
  return { ...base, main: money(cur.amount) };
}

// Full history of a levy, newest first, whatever its shape.
export function history(l) {
  const rows = [
    ...l.amounts.map(p => ({ ...p, value: money(p.amount) })),
    ...l.rates.map(p => ({ ...p, value: pct(p.rate) + (p.minimum_factor ? `, mínimo ${p.minimum_factor} ${p.minimum_series}` : '') })),
  ];
  const scales = Object.values(Object.groupBy(l.brackets, p => p.from)).map(b => ({ ...b[0], value: `Escala de ${b.length} tramos` }));
  return [...rows, ...scales].sort((a, b) => b.from.localeCompare(a.from));
}

export function brackets(l, d = TODAY) {
  return l.brackets.filter(p => inForce(p, d)).map(b => ({
    range: b.upper ? `${b.lower > 0 ? 'Más de ' + money(b.lower) + ' hasta' : 'Hasta'} ${money(b.upper)}` : `Más de ${money(b.lower)}`,
    value: money(b.amount) + (b.step ? ` + ${money(b.step_amount)} por cada ${money(b.step)} o fracción` : ''),
    status: b.status,
  }));
}

// Where a levy appears on the sheets.
export function usage(data, levyId) {
  return data.sheets.flatMap(s => s.rows.filter(r => r.cells.some(c => c.levy === levyId)).map(r => ({ sheet: s.sheet, row: r })));
}

export const notices = generated => `
  <p><strong>Este sitio no es una fuente oficial.</strong> Los valores son orientativos: cada monto cita la norma que lo fija; ante una duda, vale la norma.</p>
  <p>Datos: Licencia de Datos Abiertos – Uruguay. Código: AGPL-3.0. Datos generados el ${date(generated.slice(0, 10))}.</p>`;

export function levyDetail(l) {
  const link = (label, url) => url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>` : esc(label);
  const hist = history(l).map(p => {
    const s = sourceOf(p);
    return `<tr class="st-${p.status}${pick([p]).cur ? ' now' : ''}"><td>${date(p.from)}</td><td>${date(p.to)}</td><td class="num">${esc(p.value)}</td><td>${link(s.label, s.url)}</td><td><span class="chip">${STATUS[p.status] ?? p.status}</span></td></tr>`;
  }).join('');
  const ex = l.exemptions.map(e => `<li>${esc(e.scope)} <small>${link(`${normLabel(e.norm)} art. ${e.article}`, e.url)}</small></li>`).join('');
  const pay = l.payments.map(p => `<li>${METHOD[p.method] ?? p.method}${p.note ? ` · ${esc(p.note)}` : ''}</li>`).join('');
  return `<div class="levy-detail">
    <h3>${esc(l.name)}</h3>
    <dl>
      <dt>Naturaleza</dt><dd>${NATURE[l.legal_nature] ?? l.legal_nature}</dd>
      <dt>Lo crea</dt><dd>${l.basis ? link(`${normLabel(l.basis.norm)} art. ${l.basis.article}`, l.basis.url) : '—'}</dd>
      <dt>Organismo</dt><dd>${l.agency ? link(l.agency.name, l.agency.url) : '—'}</dd>
    </dl>
    <div class="scroll"><table class="hist"><thead><tr><th>Desde</th><th>Hasta</th><th>Valor</th><th>Fuente</th><th>Estado</th></tr></thead><tbody>${hist}</tbody></table></div>
    ${pay ? `<h4>Cómo se paga</h4><ul>${pay}</ul>` : ''}
    ${ex ? `<h4>Exenciones</h4><ul>${ex}</ul>` : ''}
  </div>`;
}
