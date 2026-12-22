// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

export const TODAY = new Date().toISOString().slice(0, 10);

export const AUDIENCE = { lawyers: 'Abogados', notaries: 'Escribanos', public: 'Público en general' };
export const SECTIONS = {
  summary: 'Resumen', detail: 'Detalle por acto procesal',
  acts: 'Actos', registry: 'Registrales', professional: 'Profesionales', judicial: 'Judiciales',
};
export const STATUS = { verified: 'Verificado', unconfirmed: 'A confirmar', proposed: 'Propuesto' };
export const NATURE = { tax: 'Impuesto', fee: 'Tasa', social_security_contribution: 'Prestación de seguridad social' };
export const METHOD = { physical_stamp: 'Timbre físico', electronic: 'Pago electrónico', mixed: 'Físico o electrónico' };
export const ADJUST = { annual: 'Anual', semiannual: 'Semestral', four_monthly: 'Cuatrimestral', computed: 'Se calcula' };
export const FORM = { fixed: 'Monto fijo', scale: 'Escala', rate: 'Porcentaje' };
export const KIND = { law: 'Ley', decree: 'Decreto', circular: 'Circular', court_rule: 'Acordada', resolution: 'Resolución', official_table: 'Publicación oficial' };
export const ROLE = { basis: 'Crea el gravamen', amount: 'Fija el monto', bracket: 'Fija la escala', rate: 'Fija el porcentaje', payment: 'Regula el pago', exemption: 'Exonera' };
export const TYPE = { procedure: 'Trámite', levy: 'Timbre', norm: 'Norma' };

export async function load() {
  let res = await fetch('data.json').catch(() => null);
  if (!res?.ok) res = await fetch('../../out/data.json');
  const data = await res.json();
  const ctx = {
    data,
    levies: new Map(data.levies.map(l => [l.id, l])),
    norms: new Map(data.norms.map(n => [n.id, n])),
    exemptions: new Map(data.levies.flatMap(l => l.exemptions.map(e => [e.id, { ...e, levy: l.id }]))),
    procedures: data.sheets.flatMap(s => s.rows.map(r => ({ ...r, sheet: s.sheet, headings: s.headings }))),
  };
  ctx.procMap = new Map(ctx.procedures.map(p => [p.id, p]));
  return ctx;
}

const inForce = (p, d) => p.from <= d && (!p.to || p.to >= d);
export const pick = (periods = [], d = TODAY) => ({ cur: periods.find(p => inForce(p, d)), next: periods.find(p => p.from > d) });

const num = (s, max = 2) => Number(s).toLocaleString('es-UY', { maximumFractionDigits: max });
export const money = s => '$ ' + num(s);
export const pct = s => num(Number(s) * 100, 3) + ' %';
export const date = iso => iso ? iso.split('-').reverse().join('/') : 'sin vencimiento';
export const month = ym => { const [y, m] = ym.split('-'); return `${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'][m - 1]} ${y}`; };
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/(\d)\.(?=\d)/g, '$1');
const ext = (url, label) => /^https?:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener">${label}</a>` : label;

// Hash routes: #t-<levy>, #n-<norm>, #p-<procedure>. Only plain #name survives the viewer.
export const href = (type, id) => `#${{ levy: 't', norm: 'n', procedure: 'p' }[type]}-${id}`;
export function route(ctx) {
  const m = /^#([tnp])-(.+)$/.exec(location.hash);
  if (!m) return null;
  const type = { t: 'levy', n: 'norm', p: 'procedure' }[m[1]];
  const item = { levy: ctx.levies, norm: ctx.norms, procedure: ctx.procMap }[type].get(m[2]);
  return item ? { type, item } : null;
}

export function normName(ctx, id) {
  const n = ctx.norms.get(id);
  if (!n) return id ?? 'sin norma';
  const y = String(n.year ?? '');
  switch (n.kind) {
    case 'law': return `Ley ${num(n.number, 0)}`;
    case 'decree': return /^decree-law/.test(n.id) ? `Decreto-ley ${num(n.number, 0)}` : `Decreto ${n.number}/${y.slice(1)}`;
    case 'circular': return `Circular ${n.number}/${y}`;
    case 'court_rule': return `Acordada ${n.number}/${y}`;
    case 'resolution': return `Resolución ${n.number}/${y}`;
    default: return n.id.startsWith('diario-oficial') ? `Diario Oficial ${num(n.number, 0)}` : (n.title ?? n.id);
  }
}
export const normLink = (ctx, id, article) => ctx.norms.has(id)
  ? `<a href="${href('norm', id)}">${esc(normName(ctx, id))}${article ? ` art. ${esc(article)}` : ''}</a>`
  : `<span>${esc(id ?? 'sin norma oficial')}</span>`;

export const forms = l => [l.amounts.length && 'fixed', l.brackets.length && 'scale', l.rates.length && 'rate'].filter(Boolean);
const sourceId = p => typeof p.source === 'object' ? p.source?.id : p.source;

// One line answer for a levy today: "$ 742", "5 %", "Escala".
export function headline(l, d = TODAY) {
  const fixed = l.amounts.filter(a => !a.quantity);
  const { cur, next } = pick(fixed, d);
  if (cur) return { text: money(cur.amount), cur, next: next && money(next.amount), nextFrom: next?.from };
  const perQty = l.amounts.filter(a => a.quantity && inForce(a, d));
  if (perQty.length) return { text: `${money(perQty[0].amount)} por ${num(perQty[0].quantity)} UR`, cur: perQty[0] };
  const r = pick(l.rates, d).cur;
  if (r) return { text: pct(r.rate), cur: r };
  const b = l.brackets.find(b => inForce(b, d));
  if (b) return { text: 'Según escala', cur: b };
  return { text: '—' };
}

export const levyFacets = l => ({ agency: l.agency.id, nature: l.legal_nature, form: forms(l), status: headline(l).cur?.status ?? 'none' });

// Unified search over procedures, levies and norms.
export function index(ctx) {
  const items = [];
  for (const p of ctx.procedures) {
    const levyIds = p.cells.map(c => c.levy).filter(Boolean);
    items.push({ type: 'procedure', id: p.id, title: p.name, sub: `${AUDIENCE[p.sheet]}${p.section ? ' · ' + SECTIONS[p.section] : ''}`,
      audience: p.sheet, agencies: levyIds.map(id => ctx.levies.get(id).agency.id),
      key: fold([p.name, AUDIENCE[p.sheet], ...levyIds.map(id => ctx.levies.get(id).name)].join(' ')) });
  }
  for (const l of ctx.data.levies) {
    const f = levyFacets(l);
    items.push({ type: 'levy', id: l.id, title: l.name, sub: `${l.agency.name} · ${NATURE[l.legal_nature]}`, value: headline(l).text,
      agencies: [f.agency], nature: f.nature, form: f.form, status: f.status,
      key: fold([l.name, l.agency.name, NATURE[l.legal_nature], ...ctx.data.norms.filter(n => n.cited_by.some(c => c.levy === l.id)).map(n => normName(ctx, n.id))].join(' ')) });
  }
  for (const n of ctx.data.norms) {
    items.push({ type: 'norm', id: n.id, title: normName(ctx, n.id), sub: n.title ?? KIND[n.kind], kind: n.kind,
      agencies: [...new Set(n.cited_by.map(c => ctx.levies.get(c.levy).agency.id))],
      key: fold([normName(ctx, n.id), n.title, n.number, n.year, KIND[n.kind]].join(' ')) });
  }
  return items;
}

export function search(items, q, f = {}) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return items.filter(i =>
    (!f.type || i.type === f.type) &&
    (!f.agency || i.agencies?.includes(f.agency)) &&
    (!f.audience || i.audience === f.audience) &&
    (!f.nature || i.nature === f.nature) &&
    (!f.form || i.form?.includes(f.form)) &&
    (!f.kind || i.kind === f.kind) &&
    words.every(w => i.key.includes(w)));
}

export const agencies = ctx => [...new Map(ctx.data.levies.map(l => [l.agency.id, l.agency])).values()];

// A cell of a procedure → plain answer.
export function cell(ctx, c, d = TODAY) {
  if (c.kind === 'exemption') {
    const e = ctx.exemptions.get(c.exemption);
    return { main: 'Exento', exemption: e };
  }
  if (c.kind === 'note') return { main: c.note, note: true };
  const { cur, next } = pick(c.periods, d);
  if (!cur) return { main: '—' };
  const out = { status: cur.status, computed: cur.computed, levy: c.levy, note: false, sub: c.note, period: cur,
    next: next?.amount && { from: next.from, value: money(next.amount) } };
  if (c.kind === 'scale') return { ...out, main: 'Según escala' };
  if (c.kind === 'rate') return { ...out, main: money(cur.amount), sub: `${pct(cur.rate)} con mínimo de ${money(cur.minimum)}${c.note ? ' · ' + c.note : ''}` };
  if (c.kind === 'quantity') return { ...out, main: money(cur.amount), sub: `${num(c.quantity)} UR${cur.base ? ` × UR ${month(cur.base.month.slice(0, 7))} (${money(cur.base.value)})` : ''}${c.note ? ' · ' + c.note : ''}` };
  return { ...out, main: money(cur.amount) };
}

export const statusBadge = s => s ? `<span class="badge st-${s}">${STATUS[s] ?? s}</span>` : '';

export function evidence(ev) {
  if (!ev) return '';
  const one = e => `<div class="ev">
    ${e.excerpt ? `<blockquote>${esc(e.excerpt)}</blockquote>` : ''}
    <div class="ev-meta">${ext(e.url, 'Documento')}${e.captured_at ? ` · consultado ${date(e.captured_at.slice(0, 10))}` : ''}${e.sha256 ? ` · <span class="hash" title="SHA-256 ${esc(e.sha256)}">SHA-256 ${esc(e.sha256.slice(0, 12))}…</span>` : ''}</div>
    ${e.computed_check ? `<div class="ev-meta">Control: ${esc(e.computed_check)}</div>` : ''}
  </div>`;
  return one(ev) + (ev.also ?? []).map(one).join('');
}

// ---------- Detail views (plain answer first, legal detail after) ----------

function historyRows(ctx, l) {
  const rows = [
    ...l.amounts.map(p => ({ p, what: money(p.amount) + (p.quantity ? ` por ${num(p.quantity)} UR` : '') })),
    ...l.rates.map(p => ({ p, what: pct(p.rate) + (p.minimum_amount ? `, mínimo ${money(p.minimum_amount)}` : p.minimum_factor ? `, mínimo ${num(p.minimum_factor, 4)} ${p.minimum_series}` : '') + (p.maximum_amount ? `, máximo ${money(p.maximum_amount)}` : '') })),
    ...Object.values(Object.groupBy(l.brackets, b => b.from)).map(bs => ({ p: bs[0], what: `Escala de ${bs.length} tramos`, scale: bs })),
  ].sort((a, b) => b.p.from.localeCompare(a.p.from) || Number(a.p.quantity ?? 0) - Number(b.p.quantity ?? 0));
  return rows.map(({ p, what }) => `<tr class="${inForce(p, TODAY) ? 'now' : p.from > TODAY ? 'future' : 'past'}">
    <td class="nowrap">${date(p.from)}</td><td class="nowrap">${date(p.to)}</td><td class="num">${what}</td>
    <td>${sourceId(p) ? normLink(ctx, sourceId(p)) : '<span class="muted">Sin norma oficial</span>'}</td><td>${statusBadge(p.status)}</td>
    <td><details><summary>Evidencia</summary>${evidence(p.evidence)}</details></td></tr>`).join('');
}

export function bracketTable(l, d = TODAY) {
  const bs = l.brackets.filter(b => inForce(b, d));
  if (!bs.length) return '';
  return `<table class="data"><thead><tr><th>Monto del asunto</th><th class="num">Importe</th></tr></thead><tbody>${bs.map(b => `<tr><td>${b.upper ? `${Number(b.lower) > 0 ? `Más de ${money(b.lower)} hasta` : 'Hasta'} ${money(b.upper)}` : `Más de ${money(b.lower)}`}</td><td class="num">${money(b.amount)}${b.step ? ` + ${money(b.step_amount)} por cada ${money(b.step)} o fracción` : ''}</td></tr>`).join('')}</tbody></table>`;
}

export function quantityTable(l, d = TODAY) {
  const qs = l.amounts.filter(a => a.quantity && inForce(a, d));
  if (!qs.length) return '';
  return `<table class="data"><thead><tr><th>UR</th><th class="num">Importe</th><th>Estado</th></tr></thead><tbody>${qs.map(a => `<tr><td>${num(a.quantity)}</td><td class="num">${money(a.amount)}</td><td>${statusBadge(a.status)}</td></tr>`).join('')}</tbody></table>`;
}

function compactBrackets(l, d = TODAY) {
  const bs = l.brackets.filter(b => inForce(b, d));
  if (!bs.length) return '';
  const top = bs.find(b => b.step);
  return `<table class="data"><thead><tr><th>Monto del asunto ($)</th><th class="num">Importe</th></tr></thead><tbody>${bs.map(b => `<tr><td class="nowrap">${!b.upper ? `más de ${num(b.lower)}` : Number(b.lower) > 0 ? `${num(b.lower)} a ${num(b.upper)}` : `hasta ${num(b.upper)}`}</td><td class="num">${money(b.amount)}${b.step ? ' + …' : ''}</td></tr>`).join('')}</tbody></table>${top ? `<p class="muted">Más de ${money(top.lower)}: ${money(top.amount)} + ${money(top.step_amount)} por cada ${money(top.step)} o fracción.</p>` : ''}`;
}

// A levy's table in force: the court tax scale, or montepío by UR.
export const scaleTable = l => compactBrackets(l) || quantityTable(l);
const SCALE_TITLE = l => l.brackets.length ? `Escala: ${l.name}` : `${l.name} por cantidad de UR`;
export const scaleTitle = l => SCALE_TITLE(l);
export const hasScale = l => !!l && !!scaleTable(l);
// Text that opens the levy's table on hover or focus (see tip() in the page).
export const tipped = (ctx, levyId, html) => hasScale(ctx.levies.get(levyId)) ? `<span class="tip" tabindex="0" data-scale="${esc(levyId)}">${html}</span>` : html;
export function scalesFor(ctx, r) {
  const ids = r.type === 'levy' ? [r.item.id] : r.type === 'procedure' ? r.item.cells.map(c => c.levy) : [];
  return [...new Set(ids)].map(id => ctx.levies.get(id)).filter(hasScale);
}

export function rateDetail(l, d = TODAY) {
  const r = pick(l.rates, d).cur;
  if (!r) return '';
  const rows = [
    ['Porcentaje', pct(r.rate)], ['Se aplica sobre', esc(r.base)],
    r.minimum_amount && ['Mínimo', money(r.minimum_amount)],
    r.minimum_factor && ['Mínimo', `${num(r.minimum_factor, 4)} ${r.minimum_series} vigente`],
    r.maximum_amount && ['Máximo', money(r.maximum_amount)],
    r.base_series && ['Índice de la base', `${r.base_series} de ${month(r.base_month.slice(0, 7))}`],
    r.base_rounding && ['Redondeo', 'La base se redondea hacia arriba al peso'],
  ].filter(Boolean);
  return `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
}

export const usage = (ctx, levyId) => ctx.procedures.filter(p => p.cells.some(c => c.levy === levyId));

export function levyView(ctx, l) {
  const h = headline(l), uses = usage(ctx, l.id);
  const qty = l.amounts.filter(a => a.quantity && inForce(a, TODAY));
  return `
  <header class="v-head"><div class="eyebrow">Timbre · ${esc(l.agency.name)}</div><h1>${esc(l.name)}</h1></header>
  <section class="answer">
    <div class="answer-main"><span class="lbl">Hoy</span><span class="big">${h.text}</span>${statusBadge(h.cur?.status)}</div>
    <p>${h.cur ? `Vigente desde el ${date(h.cur.from)} ${h.cur.to ? `hasta el ${date(h.cur.to)}` : 'sin fecha de vencimiento'}.` : 'Sin valor vigente.'}
    ${h.next ? ` Desde el ${date(h.nextFrom)}: <strong>${h.next}</strong>.` : ''}</p>
    ${h.cur?.status === 'unconfirmed' ? '<p class="warn">Este valor no tiene todavía una norma oficial publicada que lo respalde.</p>' : ''}
  </section>
  <section><h2>Clasificación</h2><dl class="kv">
    <dt>Organismo</dt><dd>${ext(l.agency.url, esc(l.agency.name))}</dd>
    <dt>Naturaleza</dt><dd>${NATURE[l.legal_nature]}</dd>
    <dt>Forma de cálculo</dt><dd>${forms(l).map(f => FORM[f]).join(', ')}</dd>
    <dt>Se actualiza</dt><dd>${ADJUST[l.adjustment_period] ?? l.adjustment_period}</dd>
    <dt>Lo crea</dt><dd>${normLink(ctx, l.basis.norm, l.basis.article)}</dd>
  </dl></section>
  ${qty.length ? `<section><h2>Montos por cantidad de UR</h2><div class="scroll">${quantityTable(l)}</div></section>` : ''}
  ${l.brackets.length ? `<section><h2>Escala vigente</h2><div class="scroll">${bracketTable(l)}</div></section>` : ''}
  ${l.rates.length ? `<section><h2>Cómo se calcula</h2>${rateDetail(l)}</section>` : ''}
  ${l.payments.length ? `<section><h2>Cómo se paga</h2><ul class="plain">${Object.values(Object.groupBy(l.payments, p => [p.method, p.note, p.source, p.status].join('|'))).map(ps => `<li><strong>${METHOD[ps[0].method]}</strong> ${statusBadge(ps[0].status)}${ps[0].note ? `<br>${esc(ps[0].note)}` : ''}
    <ul class="scopes">${ps.map(p => `<li>${esc(p.scope)} <span class="muted">desde ${date(p.from)}${p.to ? ` hasta ${date(p.to)}` : ''}</span></li>`).join('')}</ul>
    ${ps[0].source ? normLink(ctx, ps[0].source) : ''}<details><summary>Evidencia</summary>${[...new Map(ps.map(p => [p.evidence?.url + p.evidence?.excerpt, p.evidence])).values()].map(evidence).join('')}</details></li>`).join('')}</ul></section>` : ''}
  ${l.exemptions.length ? `<section><h2>Exenciones</h2><ul class="plain">${l.exemptions.map(e => `<li>${esc(e.scope)}<br>${normLink(ctx, e.norm, e.article)} · desde ${date(e.from)} ${statusBadge(e.status)}<details><summary>Evidencia</summary>${evidence(e.evidence)}</details></li>`).join('')}</ul></section>` : ''}
  <section><h2>Historial de valores</h2><div class="scroll"><table class="data hist"><thead><tr><th>Desde</th><th>Hasta</th><th class="num">Valor</th><th>Norma</th><th>Estado</th><th></th></tr></thead><tbody>${historyRows(ctx, l)}</tbody></table></div></section>
  <section><h2>Trámites que lo usan</h2>${uses.length ? `<ul class="links">${uses.map(p => `<li><a href="${href('procedure', p.id)}">${esc(p.name)}</a> <span class="muted">${AUDIENCE[p.sheet]}</span></li>`).join('')}</ul>` : '<p class="muted">Ningún trámite cargado lo usa todavía.</p>'}</section>`;
}

export function normView(ctx, n) {
  const byLevy = Object.groupBy(n.cited_by, c => c.levy);
  const idx = ctx.data.indices.filter(i => i.norm === n.id);
  return `
  <header class="v-head"><div class="eyebrow">Norma · ${KIND[n.kind]}</div><h1>${esc(normName(ctx, n.id))}</h1>${n.title ? `<p class="lede">${esc(n.title)}</p>` : ''}</header>
  <section class="answer"><p>${n.cited_by.length ? `Esta norma respalda <strong>${Object.keys(byLevy).length}</strong> timbre${Object.keys(byLevy).length === 1 ? '' : 's'} del sitio.` : idx.length ? 'Esta norma fija el valor de un índice económico.' : 'Norma citada como contexto o evidencia complementaria.'}</p></section>
  <section><h2>Datos de la norma</h2><dl class="kv">
    <dt>Tipo</dt><dd>${KIND[n.kind]}</dd>
    ${n.number ? `<dt>Número</dt><dd>${esc(n.number)}${n.year ? ` de ${n.year}` : ''}</dd>` : ''}
    ${n.date ? `<dt>Fecha</dt><dd>${date(n.date)}</dd>` : ''}
    ${n.validation_code ? `<dt>Código de validación</dt><dd><code>${esc(n.validation_code)}</code></dd>` : ''}
    <dt>Texto oficial</dt><dd>${ext(n.url, esc(n.url))}</dd>
  </dl></section>
  ${Object.keys(byLevy).length ? `<section><h2>Timbres que respalda</h2><table class="data"><thead><tr><th>Timbre</th><th>Qué hace la norma</th><th class="num">Hoy</th></tr></thead><tbody>${Object.entries(byLevy).map(([id, cs]) => { const l = ctx.levies.get(id); return `<tr><td><a href="${href('levy', id)}">${esc(l.name)}</a></td><td>${cs.map(c => ROLE[c.role] + (c.article ? ` (art. ${esc(c.article)})` : '')).join('; ')}</td><td class="num">${tipped(ctx, id, headline(l).text)}</td></tr>`; }).join('')}</tbody></table></section>` : ''}
  ${idx.length ? `<section><h2>Índices que fija</h2><table class="data"><thead><tr><th>Índice</th><th>Rige</th><th class="num">Valor</th></tr></thead><tbody>${idx.map(i => `<tr><td>${i.series}${i.reference_month ? ` correspondiente a ${month(i.reference_month)}` : ''}</td><td>${month(i.effective_month)}</td><td class="num">${money(i.value)}</td></tr>`).join('')}</tbody></table></section>` : ''}
  ${n.articles.length ? `<section><h2>Artículos citados</h2>${n.articles.map(a => `<div class="article"><h3>${ext(a.url, `Artículo ${esc(a.article)}`)}</h3>${a.excerpt ? `<blockquote>${esc(a.excerpt)}</blockquote>` : ''}</div>`).join('')}</section>` : ''}`;
}

export function procedureView(ctx, p) {
  const cells = p.headings.map(h => ({ h, c: p.cells.find(c => c.heading === h.heading) })).filter(x => x.c);
  return `
  <header class="v-head"><div class="eyebrow">Trámite · ${AUDIENCE[p.sheet]}${p.section ? ' · ' + SECTIONS[p.section] : ''}</div><h1>${esc(p.name)}</h1>
  ${p.reference ? `<p class="lede">Arancel notarial, art. ${esc(p.reference)}</p>` : ''}${p.origin === 'added' ? '<p class="lede">Agregado al relevamiento original.</p>' : ''}</header>
  <section class="answer"><h2>Qué timbres lleva hoy</h2><table class="data"><tbody>${cells.map(({ h, c }) => {
    const v = cell(ctx, c);
    const right = v.note ? `<span class="muted">${esc(v.main)}</span>`
      : v.exemption ? `Exento<br><span class="muted">${esc(v.exemption.scope)}</span><br>${normLink(ctx, v.exemption.norm, v.exemption.article)}`
      : `<strong class="num">${tipped(ctx, c.levy, esc(v.main))}</strong> ${statusBadge(v.status)}${v.sub ? `<br><span class="muted">${esc(v.sub)}</span>` : ''}${v.next ? `<br><span class="muted">Desde el ${date(v.next.from)}: ${v.next.value}</span>` : ''}`;
    return `<tr><th scope="row">${esc(h.label)}</th><td>${right}</td><td>${c.levy ? `<a href="${href('levy', c.levy)}">${esc(ctx.levies.get(c.levy).name)}</a>` : ''}</td></tr>`;
  }).join('')}</tbody></table></section>`;
}

// Classified list of one collection, grouped (levies by agency, procedures by audience, norms by kind).
const PLURAL = { law: 'Leyes', decree: 'Decretos', circular: 'Circulares', court_rule: 'Acordadas', resolution: 'Resoluciones', official_table: 'Publicaciones oficiales' };
const table = (head, rows) => `<div class="scroll"><table class="data list"><thead><tr>${head.map(h => `<th${h.startsWith('#') ? ' class="num"' : ''}>${h.replace('#', '')}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const group = (title, n, noun, body) => `<div class="group"><h2>${esc(title)} <span class="n">${n} ${noun}${n === 1 ? '' : 's'}</span></h2>${body}</div>`;

export function listing(ctx, type, ids) {
  if (type === 'levy') return agencies(ctx).map(a => {
    const ls = ctx.data.levies.filter(l => l.agency.id === a.id && ids.has(l.id));
    return ls.length ? group(a.name, ls.length, 'timbre', table(['Timbre', 'Naturaleza', 'Forma', '#Hoy', 'Vigente hasta', '#Próximo', 'Estado'], ls.map(l => {
      const h = headline(l);
      return `<tr><td><a href="${href('levy', l.id)}">${esc(l.name)}</a></td><td>${NATURE[l.legal_nature]}</td><td>${forms(l).map(f => FORM[f]).join(', ')}</td><td class="num">${tipped(ctx, l.id, h.text)}</td><td class="nowrap">${h.cur ? date(h.cur.to) : ''}</td><td class="num">${h.next ? `${h.next}<br><span class="muted">desde ${date(h.nextFrom)}</span>` : ''}</td><td>${statusBadge(h.cur?.status)}</td></tr>`;
    }))) : '';
  }).join('');
  if (type === 'procedure') return ctx.data.sheets.map(s => {
    const ps = ctx.procedures.filter(p => p.sheet === s.sheet && ids.has(p.id));
    return ps.length ? group(AUDIENCE[s.sheet], ps.length, 'trámite', table(['Trámite', ...s.headings.map(h => '#' + h.label)], ps.map(p => `<tr><td><a href="${href('procedure', p.id)}">${esc(p.name)}</a>${p.section ? `<br><span class="muted">${SECTIONS[p.section]}</span>` : ''}</td>${s.headings.map(h => {
      const c = p.cells.find(c => c.heading === h.heading);
      if (!c) return '<td></td>';
      const v = cell(ctx, c);
      return `<td class="${v.note ? 'muted' : 'num'}">${v.note ? esc(v.main) : tipped(ctx, c.levy, esc(v.main))}${v.status === 'unconfirmed' ? ` ${statusBadge('unconfirmed')}` : ''}</td>`;
    }).join('')}</tr>`))) : '';
  }).join('');
  return [...new Set(ctx.data.norms.map(n => n.kind))].map(k => {
    const ns = ctx.data.norms.filter(n => n.kind === k && ids.has(n.id));
    return ns.length ? group(PLURAL[k], ns.length, 'norma', table(['Norma', 'Título', 'Fecha', '#Timbres que respalda'], ns.map(n => `<tr><td><a href="${href('norm', n.id)}">${esc(normName(ctx, n.id))}</a></td><td>${esc(n.title ?? '')}</td><td class="nowrap">${n.date ? date(n.date) : ''}</td><td class="num">${new Set(n.cited_by.map(c => c.levy)).size || '—'}</td></tr>`))) : '';
  }).join('');
}

export const view = (ctx, r) => r.type === 'levy' ? levyView(ctx, r.item) : r.type === 'norm' ? normView(ctx, r.item) : procedureView(ctx, r.item);

export const notices = generated => `
  <p><strong>Este sitio no es una fuente oficial.</strong> Cada valor cita la norma que lo fija; ante cualquier diferencia, vale la norma publicada.</p>
  <p>Datos bajo la Licencia de Datos Abiertos – Uruguay. Código bajo AGPL-3.0. Datos generados el ${date(generated.slice(0, 10))}. Relevamiento iniciado por Kiosco Orión.</p>`;
