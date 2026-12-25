<h1 align="center">Timbres UY</h1>

<p align="center">What each Uruguayan stamp duty costs today, and which law backs it.</p>

<p align="center">
  <a href="https://github.com/leomenini/Timbres-uy/actions/workflows/ci.yml"><img src="https://github.com/leomenini/Timbres-uy/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/leomenini/Timbres-uy" alt="License"></a>
  <img src="https://img.shields.io/badge/node-24-339933?logo=nodedotjs&logoColor=white" alt="Node 24">
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 17">
</p>

<p align="center">
  <img src="docs/screenshots/landing.png" alt="Landing page: search box, examples, and the UR and BPC charts" width="860">
</p>

An open public reference of Uruguayan stamp duties and levies (professional, notarial, judicial and registry), for professionals and the general public. Every amount carries the norm that creates the levy, the norm that sets the amount, its validity period and a status (`verified`, `unconfirmed` or `proposed`). The data lives as YAML in git. A throwaway PostgreSQL validates it in CI and exports one JSON file for a static site. *Valores vigentes de los timbres uruguayos, cada uno con la ley que lo respalda.*

**Why it exists:** the information is public, but it is spread across laws, decrees, court circulars and each fund's tables. Finding the amount in force means searching again every time, and quick answers from search engines or AI assistants can mix in outdated values or make them up. This site puts it in one place, cites it and keeps it current, so anyone can look it up and rely on it. It is an information site for professional filing agents (gestores), official stamp sales agents, lawyers, notaries and anyone with a procedure to file. It also answers questions at a counter, but that is not its main purpose. The survey was started by Kiosco Orión.

**Status:** the backend is done. The data currently holds 46 levies, 65 norms, 24 economic index values, 140 procedures and 280 located official sales agents. The site is in progress (phase 2): search, filters, cards with conditions, exemptions and gaps, UR and BPC charts, a map of official sales agents and a dark mode. The first harness adapter (the monthly UR from IMPO) is in; the deploy and the other adapters come next. See the roadmap below.

This is not an official source. Check the official source linked to each amount before you rely on it.

**AI-generated descriptions:** the short description of each procedure (`description` in `data/procedures/`, shown on the "Trámites" page and when you tap a procedure's name) was drafted with AI. It is subject to mistakes and corrections, and is being reviewed. Amounts, norms and dates are not AI-generated: they come from official sources with evidence.

## Quick start

Needs Node 24 (through `nvm`) and the PostgreSQL 17 binaries. No Docker and no running database service.

```bash
git clone https://github.com/leomenini/Timbres-uy.git && cd Timbres-uy
nvm install
sudo apt install postgresql && sudo systemctl disable --now postgresql
npm ci
```

```bash
npm run export   # load data/ into a throwaway Postgres, validate it, write out/data.json
```

If a constraint fails, the loader names the file and the row.

## The site

<p align="center">
  <img src="docs/screenshots/search.png" alt="Search for 'desalojo': filters, one card per procedure with its stamps and amounts, reference values and a map" width="860">
</p>

Search a procedure, filter by type, agency or stamp, and read each card: stamp, amount in force, the norm behind it, conditions, exemptions and the levies the site cannot show yet. Pending amounts are marked.

<p align="center">
  <img src="docs/screenshots/agents.png" alt="Official sales agents page: map and list with one color per agency" width="860">
</p>

The official agents page maps the stamp sales points of the Caja de Profesionales and the Caja Notarial, with a locality picker.

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="The same search on a phone" width="260">
</p>

Try it locally: `npm run export && npm run dev`.

## Roadmap

Phases run in this order. The harness comes after the first real cycle because January's documents are its tests.

| Phase | What | Status |
|---|---|---|
| 0 | Research: sources, legal framework, data model | Done |
| 1 | Backend: schema, `data/` loaded from the printed sheet, CI with a throwaway Postgres, JSON export | Done (2026-12-22) |
| 2 | Site: search, filters, cards, reference values, official agents map | In progress |
| 4 | Deploy: static hosting and domain (D-006, D-007 open) | Pending |
| 5 | First real cycle: the 2027-01-01 amounts, each as a PR with evidence | January 2027 |
| 3 | Harness: one adapter per official source, daily, opening PRs with evidence | Started: UR adapter (2026-12-25) |

## Usage

| Command | What it does |
|---|---|
| `npm run load` | Load `data/` into a throwaway Postgres and print what it loaded |
| `npm run export` | Same, then write `out/data.json`: every levy's full history, the norms with the levies they back, the indices and the sheets |
| `npm run dev` | Site dev server (reads `out/data.json`, so export first) |
| `npm run build` | Static site in `web/dist/` |
| `npm test` | Database tests, each on a throwaway Postgres |
| `npm run typecheck` | `tsc --noEmit` |

In `out/data.json`, amounts are exact strings (`"742.00"`), dates are inclusive, and `to: null` means the period has no end date yet. `out/` is not committed.

## Details

<details>
<summary><b>How it works</b></summary>

```
data/*.yaml → PostgreSQL in CI (validates) → out/data.json → static site
```

1. `data/` holds agencies, norms, levies, amounts, brackets, rates, payments, exemptions, indices and procedures.
2. `scripts/with-ephemeral-pg.sh` starts a disposable Postgres, and the same script runs locally and in CI.
3. `db/schema.sql` applies the rules. Validity periods of one levy can never overlap (`EXCLUDE`), and amounts are stored as `numeric`.
4. `db/export.sql` resolves everything into JSON.
5. The Astro site in `web/` reads `out/data.json` at build time (`web/src/lib/data.ts`). The value in force is picked in the browser with the viewer's date (D-019).

The site is static because amounts change four or five times a year. Data changes come in as PRs with evidence, and a human merges them. A planned scheduled harness will open those PRs from official sources. It never publishes on its own.

</details>

<details>
<summary><b>Database schema</b></summary>

```
  agency ◄── levy ──► norm_article ──► norm      (basis: the article that creates it)
              ▲
              │ levy_id
   ┌──────────┬───────────┬───────────┬────────────┐
   │          │           │           │            │
levy_amount levy_bracket levy_rate levy_payment levy_exemption
   └──────────┴───────────┴───────────┴────────────┘
                          │ source_norm_id / norm_id
                          ▼
                         norm                  (the norm that set the value)

  economic_index ──► norm                      (UR, BPC, IPC, IMS by month)

  sheet_heading ◄── procedure_item ──────────────► levy
        ▲             │       │  └─ exemption_id ─► levy_exemption
        │             │       ▼                        ▲
        │             │  procedure_item_exemption ─────┘
        │             ▼
        └──────── procedure ◄── procedure_gap ──► levy (optional)
                  (sheets: lawyers, notaries, public)

  sales_agent ──► agency                       (official points of sale, with location)
```

| Table | Holds |
|---|---|
| `norm`, `norm_article` | Laws, decrees, circulars, court rules, resolutions and official tables, with the cited articles and excerpts |
| `levy` | Each stamp duty or levy, the agency that collects it, the norm article that creates it and, when the law splits it by court, its `courts` |
| `levy_amount` | Fixed amounts, optionally per quantity (montepío per UR) |
| `levy_bracket`, `levy_rate` | Scales by amount brackets, and rates |
| `levy_payment`, `levy_exemption` | How and where it is paid, and who is exempt. An exemption without a known article can only be `unconfirmed` |
| `economic_index` | Index values by month, such as the UR |
| `procedure`, `sheet_heading` | The printed sheet's procedures and each sheet's columns |
| `procedure_item` | The levy in each column, with typed fields instead of free notes (D-020): `applies`, `amount_role`, `printed_amount`, `review`, and `note` + `note_kind` only when no field fits |
| `procedure_item_exemption` | The exemptions a cell shows next to its amount |
| `procedure_gap` | Levies a procedure carries but the site doesn't show: `no_source` or `not_modeled` |
| `sales_agent` | Official sales agents of each agency, with an optional location (coordinates, precision, source) and the evidence it came from |

Every value table has a validity period. The `EXCLUDE` constraints stop two periods of the same levy from overlapping. The load fails if the same note text repeats three times in a sheet.

</details>

<details>
<summary><b>Sources</b></summary>

Official sources first: IMPO, Poder Judicial circulars, decrees on Presidencia, DGI, Caja Notarial and BPS. Trade bodies (AEU) come second. A secondary source on its own leaves an amount `unconfirmed`. The format and pitfalls of each source are in `docs/sources.md`.

</details>

<details>
<summary><b>Docs</b></summary>

| File | Contents |
|---|---|
| `AGENTS.md` / `CLAUDE.md` | Project brief for contributors and AI agents (identical) |
| `docs/legal-framework.md` | Laws, each levy and its status, the change calendar |
| `docs/data-model.md` | Schema and its design questions |
| `docs/sources.md` | Every source's format, pitfalls and test documents |
| `docs/decisions.md` | Every decision, with the alternatives and its status |
| `docs/architecture.md` | Why static, the site's pages, hosting, harness design |
| `docs/sales-agents.md` | Official sales agents: sources, geocoding, map |
| `docs/glossary.md` | Domain terms and the fixed English identifiers |

The docs are in Spanish.

</details>

## Contributing

Read `AGENTS.md` first. To report an outdated amount, open an issue that includes the official source URL. Amounts without an official source stay `unconfirmed`.

## License

Code: [AGPL-3.0-only](LICENSE), with the additional terms in [`timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md`](timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md). Data and docs: Licencia de Datos Abiertos – Uruguay ([`timbres-uy-licenses/LICENSE-DATA.md`](timbres-uy-licenses/LICENSE-DATA.md)).
