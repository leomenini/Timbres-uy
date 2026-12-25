// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { esc, fold } from '../lib/resolve.ts';

type Option = { value: string; label: string; n?: number; sub?: string };

// Typing lists matching places; the map only changes when one is picked, or when the box is emptied.
export function placePicker(onPick: (value: string) => void) {
  const root = document.querySelector<HTMLElement>('.place-picker')!, input = root.querySelector('input')!, menu = root.querySelector('ul')!;
  const options: Option[] = JSON.parse(root.dataset.options!), agents: Option[] = JSON.parse(root.dataset.agents ?? '[]');
  let shown: Option[] = [], active = -1;
  const close = () => { menu.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const open = () => {
    const f = fold(input.value.trim());
    shown = [...options.filter(o => fold(o.label).includes(f)).sort((a, b) => Number(!fold(a.label).startsWith(f)) - Number(!fold(b.label).startsWith(f))),
      ...(f.length < 3 ? [] : agents.filter(o => fold(`${o.label} ${o.sub}`).includes(f)).slice(0, 8))];
    active = -1;
    menu.innerHTML = shown.length
      ? shown.map((o, i) => `<li role="option" id="place-${i}" data-i="${i}" aria-selected="false"><span>${esc(o.label)}${o.sub ? `<span class="place-sub">${esc(o.sub)}</span>` : ''}</span>${o.n ? `<span class="place-n">${o.n}</span>` : ''}</li>`).join('')
      : '<li class="opt-empty">Ninguna localidad ni dirección coincide.</li>';
    menu.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  const pick = (o: Option) => { input.value = o.label; close(); onPick(o.value); };
  const move = (step: number) => {
    if (!shown.length) return;
    menu.querySelector('[aria-selected=true]')?.setAttribute('aria-selected', 'false');
    active = (active + step + shown.length) % shown.length;
    const li = menu.querySelector<HTMLElement>(`#place-${active}`)!;
    li.setAttribute('aria-selected', 'true');
    li.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', li.id);
  };
  input.addEventListener('focus', open);
  input.addEventListener('input', () => { open(); if (!input.value.trim()) onPick(''); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (menu.hidden) open(); move(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Enter') { e.preventDefault(); const o = shown[active] ?? (shown.length === 1 ? shown[0] : undefined); if (o) pick(o); }
    else if (e.key === 'Escape') close();
  });
  menu.addEventListener('mousedown', e => {
    const li = (e.target as Element).closest<HTMLElement>('[data-i]');
    if (li) { e.preventDefault(); pick(shown[Number(li.dataset.i)]); }
  });
  document.addEventListener('click', e => { if (!root.contains(e.target as Node)) close(); });
}
