// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { esc, view, resolve, conditions, setsAt, GAP_REASON, type Gap, bracketsAt, quantityRows, indexAt, monthName, money, ur, date, type IndexValue, type Legal, type Line, type NormLink, type Scales, type Series, type View } from '../lib/resolve.ts';
import { agencyBadge } from './map.ts';
import { ICON, STATUS } from '../lib/status.ts';

export { esc };
export const payload = <T>(id: string): T => JSON.parse(document.getElementById(id)!.textContent!);

export type Proc = { id: string; name: string; title: string; description?: string; sheet: string; cat: string; agencies: string[]; stamps: string[]; key: string; lines: Line[]; gaps: Gap[]; variants?: { label: string; lines: Line[] }[] };
export type Ctx = { scales: Scales; titles: Record<string, string>; legal: Record<string, Legal>; profiles: Record<string, string>; cats: Record<string, string>; indices: Series[]; agencyNames: Record<string, string>; mapAgencies: string[]; base: string; d: string };

const icon = (pending?: boolean, text = STATUS.pending) => pending ? `<span class="st-wrap">${ICON.pending}<span class="st-text">${text}</span></span>` : '';
const mark = (pending?: boolean, text = STATUS.pending) => pending ? `<span class="st-wrap" title="${text}">${ICON.pending}<span class="sr">${text}</span></span>` : '';
// Long text shows one line with "Ver más"; short text shows whole.
const why = (text: string, cls: string, extra = '') => text.length > 70
  ? `<details class="${cls} why"><summary><span class="why-lead">${esc(text)}${extra}</span><span class="why-btn">Ver más</span></summary></details>`
  : `<span class="${cls}">${esc(text)}${extra}</span>`;
const chevron = '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';

function scaleTable(levy: string, c: Ctx, v: View) {
  const tr = (hit: boolean, a: string, b: string) => `<tr${hit ? ' class="hit"' : ''}><td>${a}</td><td>${b}</td></tr>`;
  const bs = bracketsAt(c.scales.brackets[levy], c.d);
  const rows = bs.length
    ? bs.map((b, i) => tr(i === v.row, b.upper ? `hasta ${money(b.upper).slice(2)}` : `más de ${money(b.lower).slice(2)}`,
        money(b.amount) + (b.step ? ` + ${money(b.step_amount!)} por cada ${money(b.step)} o fracción` : '')))
    : quantityRows(c.scales.quantities[levy], c.d, v.qty).map(q => tr(Number(q.quantity) === Number(v.qty?.quantity), ur(q.quantity), money(q.amount)));
  return `<table class="scale">${bs.length ? '<thead><tr><th>Monto del asunto ($)</th><th>Importe</th></tr></thead>' : ''}<tbody>${rows.join('')}</tbody></table>`;
}

function agencyTag(l: Line, c: Ctx) {
  if (!l.agency) return '';
  const name = esc(c.agencyNames[l.agency] ?? l.agency);
  return c.mapAgencies.includes(l.agency)
    ? `<a class="fee-agency" href="${c.base}agentes-oficiales/?caja=${l.agency}" data-agency="${l.agency}" title="${name}">${agencyBadge(l.agency)}<span class="sr">${name}</span></a>`
    : `<span class="fee-agency" title="${name}">${agencyBadge(l.agency)}<span class="sr">${name}</span></span>`;
}

function fee(l: Line, v: View, c: Ctx) {
  const amount = v.scale
    ? `<button type="button" class="scale-trigger" aria-expanded="false">${esc(v.main)}${chevron}</button>`
    : `<span class="fee-amount${v.muted ? ' muted' : ''}">${esc(v.main)}</span>`;
  return `<li class="fee">
    <div class="fee-text">
      <span class="fee-name">${esc(l.label)}</span>${agencyTag(l, c)}
      ${v.sub ? why(v.sub, 'fee-sub') : ''}
      ${conditions(l, c.d).map(k => why(k.text, 'fee-cond', mark(k.pending))).join('')}
    </div>
    <div class="fee-right">${amount}${v.muted ? '' : mark(v.pending, l.unconfirmed ? STATUS.applies : STATUS.pending)}</div>
    ${v.scale ? `<div class="scale-panel" hidden><p class="scale-title">${esc(c.titles[v.scale])}</p>${scaleTable(v.scale, c, v)}</div>` : ''}
  </li>`;
}

const norm = (n: NormLink) => n.url ? `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.name)}</a>` : esc(n.name);

function legalRow(l: Line, c: Ctx) {
  const g = c.legal[l.levy!], { cur, pending } = resolve(l.periods, c.d);
  const validity = cur ? `Vigente desde el ${date(cur.from)}${cur.to ? ` hasta el ${date(cur.to)}` : ', sin fecha de vencimiento'}.` : 'Sin valor vigente.';
  return `<div class="legal-row">
    <div class="legal-head"><strong>${esc(g.name)}</strong>${mark(pending)}</div>
    <dl>
      <dt>Organismo</dt><dd>${esc(g.agency)}</dd>
      <dt>Vigencia</dt><dd>${validity}</dd>
      ${typeof cur?.base === 'string' ? `<dt>Base</dt><dd>${esc(cur.base)}</dd>` : ''}
      <dt>Lo crea</dt><dd>${norm(g.creates)}</dd>
      ${setsAt(g.sets, c.d).length ? `<dt>Fija el monto</dt><dd>${setsAt(g.sets, c.d).map(norm).join(', ')}</dd>` : ''}
      ${l.scope ? `<dt>Aclaración</dt><dd>${why(l.scope, 'legal-text')}</dd>` : ''}
    </dl>
  </div>`;
}

export const feeItem = (l: Line, c: Ctx, asunto = 0) => fee(l, view(l, c.scales, c.d, asunto), c);
export const feeItems = (lines: Line[], c: Ctx, asunto = 0) => lines.map(l => feeItem(l, c, asunto)).join('');

// Line chart of past values with a labelled value axis. The axis spans at least 15 % of the top value,
// so small changes don't fill the whole height.
function trend(vs: IndexValue[], s: Series) {
  const W = 200, H = 84, P = { l: 34, r: 4, t: 6, b: 4 };
  const ys = vs.map(v => Number(v.value)), hi = Math.max(...ys), lo = Math.min(Math.min(...ys), hi * 0.85);
  const x = (i: number) => P.l + (i / (vs.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - lo) / (hi - lo || 1)) * (H - P.t - P.b);
  const pts = vs.map((v, i) => `${x(i).toFixed(1)},${y(Number(v.value)).toFixed(1)}`);
  const last = pts.at(-1)!.split(',');
  const ticks = [hi, (hi + lo) / 2, lo].map(v => `<line class="trend-grid" x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text class="trend-axis" x="${P.l - 4}" y="${y(v) + 2.5}">${Math.round(v).toLocaleString('es-UY')}</text>`).join('');
  return `<div class="trend" data-points='${esc(JSON.stringify(vs.map((v, i) => [x(i), y(Number(v.value)), monthName(v.month), money(v.value)])))}'>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.name)} de ${monthName(vs[0].month)} a ${monthName(vs.at(-1)!.month)}: de ${money(vs[0].value)} a ${money(vs.at(-1)!.value)}">
      ${ticks}
      <polygon class="trend-area" points="${P.l},${H - P.b} ${pts.join(' ')} ${W - P.r},${H - P.b}"/>
      <polyline class="trend-line" points="${pts.join(' ')}"/>
      <circle class="trend-end" cx="${last[0]}" cy="${last[1]}" r="3.5"/>
      <line class="trend-cross" y1="${P.t}" y2="${H - P.b}" hidden/><circle class="trend-dot" r="4" hidden/>
    </svg>
    <p class="trend-tip">${monthName(vs.at(-1)!.month)} · ${money(vs.at(-1)!.value)}</p>
    <div class="trend-scale"><span>Desde ${monthName(vs[0].month)}</span><span>${ys.at(-1)! >= ys[0] ? '+' : ''}${((ys.at(-1)! / ys[0] - 1) * 100).toLocaleString('es-UY', { maximumFractionDigits: 1 })} %</span></div>
    <div class="sr"><table><caption>${esc(s.name)} por ${s.yearly ? 'año' : 'mes'}</caption><tbody>${vs.map(v => `<tr><td>${monthName(v.month)}</td><td>${money(v.value)}</td></tr>`).join('')}</tbody></table></div>
  </div>`;
}

export const values = (c: Ctx) => c.indices.map(s => {
  const { cur, pending } = indexAt(s, c.d);
  const past = s.values.filter(v => v.month <= c.d.slice(0, 7));
  const chart = past.length > 2;
  return `<div class="value">
    <p class="value-name">${esc(s.name)}</p>
    <p class="value-amount">${chart ? `<button type="button" class="value-btn" aria-expanded="false">${cur ? money(cur.value) : '—'}${chevron}</button>` : cur ? money(cur.value) : '—'}<span class="fee-status">${icon(pending)}</span></p>
    ${cur ? `<p class="value-meta">${s.yearly ? `Año ${cur.month.slice(0, 4)}` : `Vigente en ${monthName(cur.month)}`} · ${norm(cur.norm)}</p>` : ''}
    ${chart ? `<div class="value-chart" hidden>${trend(past, s)}</div>` : ''}
  </div>`;
}).join('');

document.addEventListener('pointermove', e => {
  const svg = (e.target as Element).closest?.('.trend svg');
  if (!svg) return;
  const box = svg.closest<HTMLElement>('.trend')!, pts: [number, number, string, string][] = JSON.parse(box.dataset.points!);
  const r = svg.getBoundingClientRect(), vx = ((e.clientX - r.left) / r.width) * 200;
  const p = pts.reduce((a, b) => Math.abs(b[0] - vx) < Math.abs(a[0] - vx) ? b : a);
  const cross = svg.querySelector('.trend-cross')!, dot = svg.querySelector('.trend-dot')!;
  cross.setAttribute('x1', String(p[0])); cross.setAttribute('x2', String(p[0])); dot.setAttribute('cx', String(p[0])); dot.setAttribute('cy', String(p[1]));
  cross.removeAttribute('hidden'); dot.removeAttribute('hidden');
  box.querySelector('.trend-tip')!.textContent = `${p[2]} · ${p[3]}`;
});
document.addEventListener('pointerout', e => {
  const svg = (e.target as Element).closest?.('.trend svg');
  if (!svg || svg.contains(e.relatedTarget as Node)) return;
  svg.querySelectorAll('.trend-cross, .trend-dot').forEach(n => n.setAttribute('hidden', ''));
  const pts = JSON.parse(svg.closest<HTMLElement>('.trend')!.dataset.points!), p = pts.at(-1);
  svg.closest('.trend')!.querySelector('.trend-tip')!.textContent = `${p[2]} · ${p[3]}`;
});

export function card(p: Proc, c: Ctx, asunto = 0, open = false) {
  const pending = p.lines.some(l => { const v = view(l, c.scales, c.d); return !v.muted && v.pending; });
  const levyLines = p.lines.filter((l, i, a) => l.levy && a.findIndex(x => x.levy === l.levy) === i);
  return `<article class="card${open ? ' is-open' : ''}" id="p-${p.id}">
    <div class="card-head">
      <span>${p.description
        ? `<button type="button" class="card-title card-title-btn" aria-expanded="false" aria-controls="d-${p.id}">${esc(p.name)}${mark(pending)}</button>`
        : `<span class="card-title">${esc(p.name)}${mark(pending)}</span>`}<span class="card-meta">${esc(c.profiles[p.sheet])} · ${esc(c.cats[p.cat])}</span></span>
      ${levyLines.length ? `<button type="button" class="card-toggle" aria-expanded="${open}">${open ? 'Ocultar' : 'Qué ley lo fija'}${chevron}</button>` : ''}
    </div>
    ${p.description ? `<p class="card-desc" id="d-${p.id}" hidden>${esc(p.description)}</p>` : ''}
    ${p.variants ? `<label class="variant">Fojas <select class="variant-select" data-id="${p.id}">${p.variants.map((v, i) => `<option value="${i}">${esc(v.label)}</option>`).join('')}</select></label>` : ''}
    ${p.gaps.length ? `<div class="coverage">${why(`${levyLines.length ? 'Incompleto' : 'Sin montos'}: ${p.gaps.map(g => `${g.description} (${GAP_REASON[g.reason]})`).join(' · ')}`, 'coverage-text')}</div>` : ''}
    <ul class="fees">${feeItems(p.lines, c, asunto)}</ul>
    ${levyLines.length ? `<div class="card-legal"${open ? '' : ' hidden'}>${levyLines.map(l => legalRow(l, c)).join('')}</div>` : ''}
  </article>`;
}

document.addEventListener('click', e => {
  const t = e.target as Element;
  const trigger = t.closest<HTMLButtonElement>('.scale-trigger');
  if (trigger) {
    const open = trigger.getAttribute('aria-expanded') !== 'true';
    trigger.setAttribute('aria-expanded', String(open));
    trigger.closest('.fee')!.querySelector<HTMLElement>('.scale-panel')!.hidden = !open;
    return;
  }
  const vb = t.closest<HTMLButtonElement>('.value-btn');
  if (vb) {
    const open = vb.getAttribute('aria-expanded') !== 'true';
    vb.setAttribute('aria-expanded', String(open));
    vb.closest('.value')!.querySelector<HTMLElement>('.value-chart')!.hidden = !open;
    return;
  }
  const title = t.closest<HTMLButtonElement>('.card-title-btn');
  if (title) {
    const d = document.getElementById(title.getAttribute('aria-controls')!)!;
    d.hidden = !d.hidden;
    title.setAttribute('aria-expanded', String(!d.hidden));
    return;
  }
  const head = t.closest<HTMLButtonElement>('.card-toggle');
  if (!head) return;
  const art = head.closest('.card')!, open = !art.classList.contains('is-open');
  art.classList.toggle('is-open', open);
  head.setAttribute('aria-expanded', String(open));
  head.innerHTML = `${open ? 'Ocultar' : 'Qué ley lo fija'}${chevron}`;
  const legal = art.querySelector<HTMLElement>('.card-legal');
  if (legal) legal.hidden = !open;
});
