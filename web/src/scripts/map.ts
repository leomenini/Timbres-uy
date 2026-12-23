// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { esc } from '../lib/resolve.ts';

export type Place = { lat: number; lng: number; agents: { name: string; address: string; agency: string; precision: string }[] };

const PIN: Record<string, string> = { cjppu: 'cjppu', 'caja-notarial': 'notarial', 'poder-judicial': 'judicial' };
const URUGUAY = [[-35.05, -58.45], [-30.08, -53.1]];

// One marker per place; a place shared by several agencies shows all their colors.
export const pinStyle = (agencies: string[]) => {
  const step = 100 / agencies.length;
  return agencies.length === 1 ? `var(--pin-${PIN[agencies[0]]})`
    : `conic-gradient(${agencies.map((a, i) => `var(--pin-${PIN[a]}) ${i * step}% ${(i + 1) * step}%`).join(', ')})`;
};

export function mountMap(L: any, el: HTMLElement, places: Place[], names: Record<string, string>, outline?: object) {
  const map = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.5 });
  if (outline) L.geoJSON(outline, { style: { className: 'uy-outline' }, interactive: false }).addTo(map);
  else L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  for (const p of places) {
    const agencies = [...new Set(p.agents.map(a => a.agency))];
    const icon = L.divIcon({ className: 'pin-wrap', html: `<span class="pin${agencies.length > 1 ? ' pin-multi' : ''}${p.agents[0].precision === 'locality' ? ' pin-approx' : ''}" style="background:${pinStyle(agencies)}"></span>`, iconSize: [14, 14] });
    L.marker([p.lat, p.lng], { icon, title: p.agents.map(a => a.name).join(' · '), keyboard: true })
      .bindPopup(p.agents.map(a => `<strong>${esc(a.name)}</strong><br>${esc(a.address)}<br><span class="muted">${esc(names[a.agency])}${a.precision === 'exact' ? '' : ' · ubicación aproximada'}</span>`).join('<hr>'))
      .addTo(map);
  }
  map.fitBounds(URUGUAY);
  const panel = el.closest<HTMLElement>('.map-panel')!, toggle = panel.querySelector<HTMLButtonElement>('.map-toggle')!;
  const big = (on: boolean) => {
    panel.classList.toggle('is-big', on);
    toggle.textContent = on ? 'Cerrar' : 'Ampliar';
    toggle.setAttribute('aria-expanded', String(on));
    map.invalidateSize();
    map.fitBounds(URUGUAY);
  };
  toggle.addEventListener('click', () => big(!panel.classList.contains('is-big')));
  document.addEventListener('portal', () => { map.invalidateSize(); map.fitBounds(URUGUAY); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('is-big')) big(false); });
  return map;
}
