// SPDX-License-Identifier: AGPL-3.0-only
// Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

import raw from '../../../out/data.json';
import { fold, type Gap, type Legal, type Line, type Scales, type Series } from './resolve.ts';

const data = raw as any;
const levies = new Map<string, any>(data.levies.map((l: any) => [l.id, l]));
const norms = new Map<string, any>(data.norms.map((n: any) => [n.id, n]));
const exemptions = new Map<string, any>(data.levies.flatMap((l: any) => l.exemptions.map((e: any) => [e.id, e])));

export const AGENCY: Record<string, string> = { 'poder-judicial': 'Poder Judicial', cjppu: 'Caja de Profesionales', 'caja-notarial': 'Caja Notarial', dgr: 'Registros' };
export const PROFILE = { lawyers: 'Abogados', notaries: 'Escribanos', public: 'Público' };
export const CATEGORY = { judicial: 'Judiciales', notarial: 'Notariales', certificates: 'Certificados y recetas', filings: 'Declaraciones y registros' };
export const EXAMPLES = ['pub-medical-certificates', 'pub-medical-prescriptions', 'pub-tax-returns', 'not-act-2', 'ls-evictions'];
export const generated = data.generated_at.slice(0, 10).split('-').reverse().join('/');

const LABEL: Record<string, string> = {
  'court-fee': 'Tasa judicial', 'court-tax': 'Impuesto judicial', 'court-tax-eviction': 'Impuesto judicial (desalojo)',
  'court-tax-no-estimate': 'Impuesto judicial (sin estimación)', 'court-tax-no-estimate-peace-court': 'Impuesto judicial (Juzgado de Paz)',
  vicesima: 'Vicésima', 'notarial-montepio': 'Montepío notarial', 'enforcement-tax': 'Impuesto a las ejecuciones',
  'wills-and-legalizations-stamp': 'Timbre de Testamentos y Legalizaciones',
};
const label = (c: any, h: string) => !c.levy ? h : c.levy.startsWith('cjppu-') ? 'Timbre profesional' : LABEL[c.levy] ?? levies.get(c.levy).name;
const byFrom = (a: any, b: any) => a.from.localeCompare(b.from);
const CERT = /medical-certificate|prescription|lab-|diagnostic|surgery|childbirth|psycholog|agronomy/;

function category(sheet: string, section: string | null, levyIds: string[]): keyof typeof CATEGORY {
  if (sheet === 'lawyers' || section === 'judicial') return 'judicial';
  if (sheet === 'notaries') return section === 'acts' ? 'notarial' : 'filings';
  return levyIds.some(id => CERT.test(id)) ? 'certificates' : 'filings';
}

const rows = data.sheets.flatMap((s: any) => s.rows.map((r: any) => {
  const lines: Line[] = s.headings.flatMap((h: any) => r.cells.filter((c: any) => c.heading === h.heading).map((c: any) => ({
    label: label(c, h.label), kind: c.kind, levy: c.levy ?? undefined, agency: c.levy ? levies.get(c.levy).agency.id : undefined, quantity: c.quantity ?? undefined,
    exempt: c.exemption ? exemptions.get(c.exemption)?.scope : undefined,
    condition: c.note_kind === 'condition' ? c.note : undefined, scope: c.note_kind === 'scope' ? c.note : undefined,
    unconfirmed: c.applies === 'unconfirmed' || undefined, minimum: c.amount_role === 'minimum' || undefined,
    exemptions: c.exemptions.map((id: string) => { const e = exemptions.get(id); return { scope: e.scope, pending: e.status !== 'sourced', from: e.from, to: e.to }; }),
    courts: c.levy ? levies.get(c.levy).courts ?? undefined : undefined,
    periods: [...c.periods].sort(byFrom),
  })));
  const levyIds = lines.flatMap(l => l.levy ? [l.levy] : []);
  const cat = category(s.sheet, r.section, levyIds);
  const agencies = [...new Set(levyIds.map(id => levies.get(id).agency.id as string))];
  const labels = [...new Set(lines.flatMap(l => l.levy ? [l.label] : []))];
  const stamps = [...new Set(lines.flatMap(l => l.levy ? [l.levy.startsWith('court-tax') ? 'Impuesto judicial' : l.label] : []))];
  return { id: r.id as string, name: r.name as string, sheet: s.sheet as keyof typeof PROFILE, cat, agencies, stamps, lines,
    gaps: r.gaps.map((g: any) => ({ description: g.description as string, reason: g.reason as Gap['reason'] })),
    description: (r.description ?? undefined) as string | undefined,
    title: fold([r.name, ...(r.aliases ?? [])].join(' ')),
    key: fold([r.name, ...(r.aliases ?? []), r.description ?? '', CATEGORY[cat], ...agencies.map(a => AGENCY[a]), ...labels].join(' ')), variants: undefined as Variant[] | undefined };
}));
type Variant = { label: string; lines: Line[] };

// Rows that differ only by sheet count ("Testimonio por exhibición (3 fojas)") become one card with a selector.
const SHEETS = /^(.+?) \((\d+ fojas|cada foja siguiente)\)$/;
const order = (l: string) => Number.parseInt(l) || Infinity;
export const procedures = rows.flatMap((p: (typeof rows)[number], _: number, all: typeof rows) => {
  const m = SHEETS.exec(p.name);
  if (!m) return [p];
  const group = all.filter(o => SHEETS.exec(o.name)?.[1] === m[1]);
  if (group.length < 3) return [p];
  if (group[0] !== p) return [];
  const variants = group.map(o => ({ label: SHEETS.exec(o.name)![2].replace(/^c/, 'C'), lines: o.lines })).sort((a, b) => order(a.label) - order(b.label));
  return [{ ...p, name: m[1], title: fold(`${m[1]} fojas`), key: fold(`${m[1]} fojas ${p.key}`), lines: variants[0].lines, variants }];
});
for (const id of EXAMPLES) if (!procedures.some(p => p.id === id)) throw new Error(`EXAMPLES: unknown procedure ${id}`);
export type Procedure = (typeof procedures)[number];

const SERIES: Record<string, { name: string; yearly: boolean }> = {
  UR: { name: 'Unidad Reajustable (UR)', yearly: false },
  BPC: { name: 'Base de Prestaciones y Contribuciones (BPC)', yearly: true },
};

export const scales: Scales = { brackets: {}, quantities: {} };
for (const l of data.levies) {
  if (l.brackets.length) scales.brackets[l.id] = l.brackets.map(({ evidence, source, ...b }: any) => b).sort(byFrom);
  const qs = l.amounts.filter((a: any) => a.quantity);
  if (qs.length) scales.quantities[l.id] = qs.map(({ evidence, source, ...a }: any) => a).sort(byFrom);
}
export const SCALE_TITLE: Record<string, string> = Object.fromEntries(
  [...Object.keys(scales.brackets).map(id => [id, `Escala: ${levies.get(id).name}`]), ...Object.keys(scales.quantities).map(id => [id, `${levies.get(id).name} por UR`])]);

export function normName(id: string) {
  const n = norms.get(id);
  if (!n) return id;
  const y = String(n.year ?? '');
  const nr = Number(n.number).toLocaleString('es-UY');
  switch (n.kind) {
    case 'law': return `Ley ${nr}`;
    case 'decree': return id.startsWith('decree-law') ? `Decreto-ley ${nr}` : `Decreto ${n.number}/${y.slice(1)}`;
    case 'circular': return `Circular ${n.number}/${y}`;
    case 'court_rule': return `Acordada ${n.number}/${y}`;
    case 'resolution': return `Resolución ${n.number}/${y}`;
    case 'official_table': return n.title?.split(' - ')[0] ?? id;
    default: return n.title ?? id;
  }
}
const sourceId = (p: any) => typeof p.source === 'object' ? p.source?.id : p.source;
const link = (id: string, article?: string) => ({ name: normName(id) + (article ? `, art. ${article}` : ''), url: /^https?:/.test(norms.get(id)?.url ?? '') ? norms.get(id).url : null });

export const indices: Series[] = Object.entries(SERIES).map(([id, s]) => ({ id, ...s,
  values: data.indices.filter((i: any) => i.series === id).sort((a: any, b: any) => a.effective_month.localeCompare(b.effective_month))
    .map((i: any) => ({ month: i.effective_month, value: i.value, norm: link(i.norm) })) }));

// Sales agents with a location, merged into one place when they sit within ~40 m of each other.
const dept = (d: string) => d.replace(/ Y /g, ' y ');
const located = (data.sales_agents ?? []).filter((a: any) => a.location);
export const places: { lat: number; lng: number; agents: { id: string; name: string; address: string; agency: string; precision: string; place: string }[] }[] = [];
for (const a of located) {
  const lat = Number(a.location.latitude), lng = Number(a.location.longitude);
  const agent = { id: a.id as string, name: a.name, address: [a.address, a.locality].join(', '), agency: a.agency, precision: a.location.precision, place: `${dept(a.department)}/${a.locality}` };
  const approx = agent.precision === 'locality';
  const near = places.find(p => (p.agents[0].precision === 'locality') === approx && Math.abs(p.lat - lat) < 0.0004 && Math.abs(p.lng - lng) < 0.0004);
  if (near) near.agents.push(agent);
  else places.push({ lat, lng, agents: [agent] });
}
export const agentCounts: Record<string, number> = Object.fromEntries(Object.keys(AGENCY).map(id => [id, located.filter((a: any) => a.agency === id).length]));

// Legal detail shown when a card is expanded.
export const legal: Record<string, Legal> = Object.fromEntries([...new Set(procedures.flatMap(p => p.lines.flatMap(l => l.levy ? [l.levy] : [])))].map(id => {
  const l = levies.get(id);
  const periods = [...l.amounts, ...l.brackets, ...l.rates].filter((p: any) => sourceId(p));
  const sets = [...new Map(periods.map((p: any) => [`${p.from}|${sourceId(p)}`, { from: p.from as string, to: p.to as string | null, norm: link(sourceId(p)) }])).values()];
  return [id, { name: l.name, agency: l.agency.name, creates: link(l.basis.norm, l.basis.article), sets }];
}));
// Departments and localities with their agent counts, for the locality picker. A department value ends in "/".
const places_ = located.map((a: any) => [dept(a.department), a.locality as string]);
const count = (f: (p: string[]) => boolean) => places_.filter(f).length;
const byName = (a: string, b: string) => a.localeCompare(b, 'es');
export const placeOptions = [...new Set(places_.map(([d]) => d))].sort(byName).flatMap(d => {
  const ls = [...new Set(places_.filter(p => p[0] === d).map(p => p[1]))].sort(byName);
  return [{ value: `${d}/`, label: `${d} (todo el departamento)`, n: count(p => p[0] === d) },
    ...(ls.length > 1 ? ls : []).map(l => ({ value: `${d}/${l}`, label: l === d ? `${l} (ciudad)` : `${l}, ${d}`, n: count(p => p[0] === d && p[1] === l) }))];
});
// Each located agent, so the picker can also find an address or an agent's name.
export const agentOptions = located.map((a: any) => ({ value: `@${a.id}`, label: [a.address, a.locality].join(', '), sub: a.name as string }));
