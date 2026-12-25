// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import { esc } from '../lib/resolve.ts';

export type Agent = { id: string; name: string; address: string; agency: string; precision: string; place: string };
export type Place = { lat: number; lng: number; agents: Agent[] };

const PIN: Record<string, string> = { cjppu: 'cjppu', 'caja-notarial': 'notarial', 'poder-judicial': 'judicial' };
const URUGUAY = [[-35.05, -58.45], [-30.08, -53.1]];

// One marker per place; a place shared by several agencies shows all their colors.
export const pinStyle = (agencies: string[]) => {
  const step = 100 / agencies.length;
  return agencies.length === 1 ? `var(--pin-${PIN[agencies[0]]})`
    : `conic-gradient(${agencies.map((a, i) => `var(--pin-${PIN[a]}) ${i * step}% ${(i + 1) * step}%`).join(', ')})`;
};

const INITIALS: Record<string, string> = { cjppu: 'CJPPU', 'caja-notarial': 'CN', 'poder-judicial': 'PJ' };

export const agencyBadge = (agency: string) => PIN[agency] ? `<span class="agency-badge" style="background:var(--pin-${PIN[agency]})" aria-hidden="true">${INITIALS[agency]}</span>` : '';

export function mountMap(L: any, el: HTMLElement, places: Place[], names: Record<string, string>, outline?: object) {
  const map = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.5 });
  if (outline) L.geoJSON(outline, { style: { className: 'uy-outline' }, interactive: false }).addTo(map);
  else L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  let view: any = URUGUAY;
  const fit = () => { map.invalidateSize(); map.fitBounds(view, { maxZoom: 14, padding: [16, 16] }); };
  const markers = new Map<string, any>();
  const card = (a: Agent) => `<strong>${esc(a.name)}</strong><br>${esc(a.address)}<br><span class="muted">${esc(names[a.agency])}</span>`;
  const filter = (agencies: string[] = [], place = '') => {
    layer.clearLayers();
    markers.clear();
    const hits: Agent[] = [], pts: number[][] = [];
    for (const p of places) {
      const as = p.agents.filter(a => (!agencies.length || agencies.includes(a.agency)) && (!place || (place.endsWith('/') ? a.place.startsWith(place) : a.place === place)));
      if (!as.length) continue;
      hits.push(...as);
      pts.push([p.lat, p.lng]);
      const ids = [...new Set(as.map(a => a.agency))];
      const icon = L.divIcon({ className: 'pin-wrap', html: `<span class="pin${ids.length > 1 ? ' pin-multi' : ''}" style="background:${pinStyle(ids)}"></span>`, iconSize: [14, 14] });
      const m = L.marker([p.lat, p.lng], { icon, title: as.map(a => a.name).join(' · '), keyboard: true })
        .bindPopup(as.map(card).join('<hr>'))
        .addTo(layer);
      for (const a of as) markers.set(a.id, [m, a]);
    }
    view = pts.length && (agencies.length || place) ? pts : URUGUAY;
    fit();
    return hits;
  };
  filter();
  const panel = el.closest<HTMLElement>('.map-panel'), toggle = panel?.querySelector<HTMLButtonElement>('.map-toggle');
  if (panel && toggle) {
    const big = (on: boolean) => {
      panel.classList.toggle('is-big', on);
      toggle.textContent = on ? 'Cerrar' : 'Ampliar';
      toggle.setAttribute('aria-expanded', String(on));
      fit();
    };
    toggle.addEventListener('click', () => big(!panel.classList.contains('is-big')));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('is-big')) big(false); });
  }
  document.addEventListener('portal', fit);
  const focus = (id: string) => {
    const [m, a] = markers.get(id) ?? [];
    if (!m) return;
    map.setView(m.getLatLng(), 17);
    L.popup().setLatLng(m.getLatLng()).setContent(card(a)).openOn(map);
  };
  return { map, filter, focus };
}
