// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { FILTERS, decodeFilters, encodeState, fold, nearby, parseAmount, search, today, words } from '../lib/resolve.ts';
import { card, esc, feeItem, feeItems, payload, values, type Ctx, type Proc } from './ui.ts';

const { procs, ...rest } = payload<Omit<Ctx, 'd'> & { procs: Proc[] }>('site-data');
const c: Ctx = { ...rest, d: today() };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const q = $<HTMLInputElement>('q'), menu = $('q-menu'), asunto = $<HTMLInputElement>('asunto'), asuntoBox = $('asunto-box');
const more = $('more');
const list = $('results'), count = $('count'), clear = $('clear-filters');
const checked = (name: string) => [...document.querySelectorAll<HTMLInputElement>(`input[name=${name}]:checked`)].map(i => i.value);
const tabs = document.querySelectorAll<HTMLElement>('.nav-tab[data-profile]');
let profile = '', picked = '', active = -1, options: Proc[] = [];

// Landing shows only the search box; any search opens the portal and is kept in the URL so Back returns.
const url = () => `?${encodeState({ profile, q: q.value.trim(), filters: Object.fromEntries(FILTERS.map(k => [k, checked(k)])) })}${picked ? `#p-${picked}` : ''}`;
const sync = () => { if (document.documentElement.dataset.view === 'portal') history.replaceState(null, '', url()); };
function enter() {
  history.pushState(null, '', url());
  document.documentElement.dataset.view = 'portal';
  document.dispatchEvent(new Event('portal'));
  render();
}
function restore() {
  const u = new URLSearchParams(location.search), linked = procs.find(p => `#p-${p.id}` === location.hash), f = decodeFilters(u);
  profile = u.get('perfil') ?? '';
  picked = linked?.id ?? '';
  q.value = linked?.name ?? u.get('q') ?? '';
  for (const i of document.querySelectorAll<HTMLInputElement>('.sidebar input')) i.checked = f[i.name]?.includes(i.value) ?? false;
  document.documentElement.dataset.view = ['perfil', 'q', ...FILTERS].some(k => u.has(k)) || linked ? 'portal' : 'landing';
  document.dispatchEvent(new Event('portal'));
  render();
}

// Filters from the sidebar; the text query applies on top.
const filtered = () => {
  const cats = checked('cat'), ags = checked('agency'), stamps = checked('stamp');
  return procs.filter(p => (!profile || p.sheet === profile) && (!cats.length || cats.includes(p.cat))
    && (!ags.length || p.agencies.some(a => ags.includes(a))) && (!stamps.length || p.stamps.some(s => stamps.includes(s))));
};
const matching = () => search(filtered(), words(q.value));
const suggest = () => {
  const ps = nearby(procs, words(q.value));
  return ps.length ? `<p>¿Buscabas…? ${ps.map(p => `<button type="button" class="example" data-pick="${p.id}">${esc(p.name)}</button>`).join('')}</p>` : '';
};

const PAGE = 12;
let hits: Proc[] = [], shown = 0;
function render() {
  hits = picked ? procs.filter(p => p.id === picked) : matching();
  const x = parseAmount(asunto.value);
  const portal = document.documentElement.dataset.view === 'portal';
  for (const t of tabs) t.toggleAttribute('aria-current', portal && t.dataset.profile === profile);
  for (const e of document.querySelectorAll<HTMLElement>('.example[data-q]')) e.classList.toggle('is-active', fold(e.dataset.q!) === fold(q.value.trim()));
  const n = document.querySelectorAll('.sidebar input:checked').length;
  $('filters-toggle').textContent = n ? `Filtros (${n})` : 'Filtros';
  clear.hidden = !profile && !document.querySelector('.sidebar input:checked');
  asuntoBox.hidden = !hits.some(p => p.lines.some(l => l.kind === 'scale'));
  const text = q.value.trim();
  count.textContent = `${hits.length} trámite${hits.length === 1 ? '' : 's'}${text ? ` para «${text}»` : ''}${profile ? ` · ${c.profiles[profile]}` : ''}`;
  shown = Math.min(PAGE, hits.length);
  more.hidden = shown >= hits.length;
  list.innerHTML = hits.length
    ? hits.slice(0, shown).map(p => card(p, c, x, !!picked)).join('')
    : `<div class="empty">No encontramos trámites con esa búsqueda. Probá con otra palabra o quitá filtros.${suggest()}</div>`;
}

function openMenu() {
  options = matching();
  active = -1;
  menu.innerHTML = options.length
    ? options.map((p, i) => `<li role="option" id="opt-${i}" data-i="${i}" aria-selected="false"><span>${esc(p.name)}</span><span class="opt-meta">${esc(c.profiles[p.sheet])} · ${esc(c.cats[p.cat])}</span></li>`).join('')
    : '<li class="opt-empty">Ningún trámite coincide.</li>';
  menu.hidden = false;
  q.setAttribute('aria-expanded', 'true');
}
function closeMenu() { menu.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); }
function move(step: number) {
  if (!options.length) return;
  menu.querySelector(`[aria-selected=true]`)?.setAttribute('aria-selected', 'false');
  active = (active + step + options.length) % options.length;
  const li = $(`opt-${active}`);
  li.setAttribute('aria-selected', 'true');
  li.scrollIntoView({ block: 'nearest' });
  q.setAttribute('aria-activedescendant', li.id);
}
function pick(p: Proc) { q.value = p.name; picked = p.id; closeMenu(); enter(); }

q.addEventListener('focus', openMenu);
q.addEventListener('input', () => { picked = ''; openMenu(); render(); sync(); });
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (menu.hidden) openMenu(); move(e.key === 'ArrowDown' ? 1 : -1); }
  else if (e.key === 'Enter') { if (active >= 0) pick(options[active]); else { closeMenu(); enter(); } }
  else if (e.key === 'Escape') closeMenu();
});
menu.addEventListener('mousedown', e => {
  const li = (e.target as Element).closest<HTMLElement>('[data-i]');
  if (li) { e.preventDefault(); pick(options[Number(li.dataset.i)]); }
});
document.addEventListener('click', e => { if (!(e.target as Element).closest('.search-box')) closeMenu(); });

asunto.addEventListener('input', () => {
  const x = parseAmount(asunto.value);
  for (const art of list.querySelectorAll<HTMLElement>('.card')) {
    const p = procs.find(p => `p-${p.id}` === art.id)!, sel = art.querySelector<HTMLSelectElement>('.variant-select');
    const lines = sel ? p.variants![Number(sel.value)].lines : p.lines;
    art.querySelectorAll<HTMLElement>('.fee').forEach((li, i) => {
      if (lines[i].kind !== 'scale') return;
      const open = li.querySelector('.scale-trigger')?.getAttribute('aria-expanded') === 'true';
      li.outerHTML = feeItem(lines[i], c, x);
      if (!open) return;
      const n = art.querySelectorAll<HTMLElement>('.fee')[i];
      n.querySelector('.scale-trigger')!.setAttribute('aria-expanded', 'true');
      n.querySelector<HTMLElement>('.scale-panel')!.hidden = false;
    });
  }
});
asunto.addEventListener('blur', () => { const x = parseAmount(asunto.value); asunto.value = x ? x.toLocaleString('es-UY') : ''; });
document.addEventListener('change', e => {
  const t = e.target as HTMLSelectElement;
  if (t.matches('.sidebar input')) { picked = ''; render(); sync(); }
  if (t.matches('.variant-select')) {
    const p = procs.find(p => p.id === t.dataset.id)!;
    t.closest('.card')!.querySelector('.fees')!.innerHTML = feeItems(p.variants![Number(t.value)].lines, c, parseAmount(asunto.value));
  }
});
for (const t of tabs) t.addEventListener('click', e => { e.preventDefault(); profile = t.dataset.profile!; picked = ''; enter(); });
for (const e of document.querySelectorAll<HTMLElement>('.example[data-q]')) e.addEventListener('click', () => { q.value = e.dataset.q!; picked = ''; enter(); });
$('filters-toggle').addEventListener('click', e => {
  const b = e.currentTarget as HTMLElement, open = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(open));
  $('filters').classList.toggle('is-open', open);
});
$('q-clear').addEventListener('click', () => { q.value = ''; picked = ''; render(); sync(); q.focus(); });
clear.addEventListener('click', () => {
  document.querySelectorAll<HTMLInputElement>('.sidebar input').forEach(i => (i.checked = false));
  profile = ''; picked = ''; render(); sync();
});
document.querySelector('.brand')!.addEventListener('click', e => {
  e.preventDefault();
  history.pushState(null, '', location.pathname);
  restore();
});

$('values').innerHTML = $('values-home').innerHTML = values(c);
addEventListener('popstate', restore);
restore();
list.addEventListener('click', e => {
  const id = (e.target as Element).closest<HTMLElement>('[data-pick]')?.dataset.pick;
  if (id) pick(procs.find(p => p.id === id)!);
});
more.addEventListener('click', () => {
  const next = hits.slice(shown, shown + PAGE);
  list.insertAdjacentHTML('beforeend', next.map(p => card(p, c, parseAmount(asunto.value))).join(''));
  shown += next.length;
  more.hidden = shown >= hits.length;
});
for (const b of $('values-home').querySelectorAll<HTMLButtonElement>('.value-btn')) b.click();
const notePending = () => { $('pending-note').hidden = !list.querySelector('.st-pending'); };
new MutationObserver(notePending).observe(list, { childList: true });
notePending();
