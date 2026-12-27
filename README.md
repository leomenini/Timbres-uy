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

An open public reference of Uruguayan stamp duties and levies (professional, notarial, judicial and registry), for professionals and the general public. Every amount carries the norm that creates the levy, the norm that sets the amount, its validity period and a status (`sourced`, `unconfirmed` or `proposed`). `sourced` means the value comes from an identified official document; it is not a legal confirmation, and the site is not legal advice (D-022). The data lives as YAML in git. A throwaway PostgreSQL validates it in CI and exports one JSON file for a static site. *Valores vigentes de los timbres uruguayos, cada uno con la ley que lo respalda.*

**Why it exists:** the information is public, but it is spread across laws, decrees, court circulars and each fund's tables. Finding the amount in force means searching again every time, and quick answers from search engines or AI assistants can mix in outdated values or make them up. This site puts it in one place, cites it and keeps it current, so anyone can look it up and rely on it. It is an information site for professional filing agents (gestores), official stamp sales agents, lawyers, notaries and anyone with a procedure to file. It also answers questions at a counter, but that is not its main purpose. The survey was started by Kiosco Orión.

**Status:** the backend is done. The data currently holds 46 levies, 65 norms, 24 economic index values, 140 procedures and 280 located official sales agents. The site is in progress (phase 2): search, filters, cards with conditions, exemptions and gaps, UR and BPC charts, a map of official sales agents and a dark mode. The harness has its first two adapters (the monthly UR and the IMPO decrees: legalizations stamp, court tax and BPC) and an expiry watch that opens an issue for each levy about to run out of a value; the deploy and the other sources come next. See the roadmap below.

This is not an official source. Check the official source linked to each amount before you rely on it.

**AI-generated descriptions:** the short description of each procedure (`description` in `data/procedures/`, shown when you tap a procedure's name) was drafted with AI. It is subject to mistakes and corrections, and is being reviewed. Amounts, norms and dates are not AI-generated: they come from official sources with evidence.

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

Phases are numbered by when they were planned and run in the order of the table. The harness was brought forward: its core and the adapters for the January values were built before the first real cycle, which becomes their first real test. The adapters for the other sources come after January.

| Phase | What | Status |
|---|---|---|
| 0 | Research: sources, legal framework, data model | Done |
| 1 | Backend: schema, `data/` loaded from the printed sheet, CI with a throwaway Postgres, JSON export | Done (2026-12-22) |
| 2 | Site: search, filters, cards, reference values, official agents map | In progress |
| 4 | Deploy: static hosting and domain (D-006, D-007 open) | Pending |
| 5 | First real cycle: the 2027-01-01 amounts, each as a PR with evidence | January 2027 |
| 3 | Harness: one adapter per official source, daily, opening PRs with evidence | Core done and running in GitHub Actions (2026-12-27): UR, IMPO decrees, expiry watch, end-to-end tests. Other sources after January |

| Works today | In development | Not started |
|---|---|---|
| Data loading and validation, JSON export, CI | Site (phase 2): beta testing, manual data audit (`docs/verificaciones-pendientes.md`) | Hosting, domain and `deploy.yml` |
| Site built locally (`npm run dev`, `npm run build`) | Harness: first real cycle (January 2027) | Adapters for court circulars, CJPPU/DGI and BPS |
| Harness: UR and IMPO decrees adapters, their workflow (opens a PR, never merges), the expiry watch, the fixture command | | |

**What's next, in order** (as of 2026-12-27):

1. **Manual data review and hosting.** Sections 0 and 1 of `docs/verificaciones-pendientes.md` first: procedures whose card shows no amount, and amounts the site already shows (for example, the 19 % montepío rate has no norm loaded). Decide hosting and domain (D-006, D-007).
2. **December's UR**, late December or early January: the first harness PR opened from GitHub Actions. It checks the PR permissions and the variation band on a real value.
3. **The 2027-01-01 cycle.** Issues #6 to #12 track the 7 levies without a 2027 value. The decrees adapter covers 6 of them (legalizations stamp and the court tax); the notarial montepío is loaded by hand. Its decree runs are on the 1st and 16th, so from mid-January `harness` is also run by hand every few days. Each real decree becomes a fixture and a test case.
4. **Deploy (phase 4).** `deploy.yml` builds the static site, and only after `ci.yml` passes on that commit: data changes are pushed straight to `main`, so CI reports after the commit and the deploy is what it has to guard. Then the domain goes on the printed sheet's QR.
5. **Launch**, late January or early February, once the 2027 values are in.
6. **Before May:** the Poder Judicial circulars adapter, for the court fee from 2027-05-01. Then CJPPU/DGI before November. The full list of gaps is under "What the harness doesn't do yet" in Details.

## Usage

| Command | What it does |
|---|---|
| `npm run load` | Load `data/` into a throwaway Postgres and print what it loaded |
| `npm run export` | Same, then write `out/data.json`: every levy's full history, the norms with the levies they back, the indices and the sheets |
| `npm run dev` | Site dev server (reads `out/data.json`, so export first) |
| `npm run build` | Static site in `web/dist/` |
| `npm test` | Database, site and harness tests; the database ones on a throwaway Postgres |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run harness:ur` | Look for a new UR on IMPO; if there is one, write it into `data/` with its decree as a fixture |
| `npm run harness:decrees [year]` | Walk IMPO's decrees of the year for the legalizations stamp, the court tax and the BPC, and write what it finds |
| `npm run harness:expiry [date]` | List the levies whose last value ends within 7 days with nothing after it, as the issues the workflow opens |
| `npm run harness:fixture <url>` | Save one official document as a fixture, record it in the manifest and print its `evidence` block |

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

The site is static because amounts change four or five times a year. Data changes come in as PRs with evidence, and a human merges them. A scheduled harness opens those PRs from official sources. It never publishes on its own.

</details>

<details>
<summary><b>How the harness works</b></summary>

```
adapter: detect → fetch (bytes + sha256) → extract → validate → data/ + fixture → PR with evidence
```

- **Deterministic.** No LLM in the critical path (D-004). Parsers are written per source and tested against real official documents in `harness/fixtures/`.
- **Shared core (`harness/lib.ts`).** A descriptive User-Agent, one request per second per host, a 30 s timeout and up to 3 retries on network errors, 5xx and 429. IMPO answers a missing norm with its login page and a 200, so only a JSON body that parses counts.
- **Adapters.**
  - `harness/ur.ts`: reads the UR table on IMPO and checks each month's decree (a UR decree, the month before the one in force, the value written in its text). Each new month must follow the last one and move between −2 % and +10 % (IMPO's table moved between −0.73 % and +6.30 % from 2005 to 2026); outside that band it is written but flagged, and the job fails.
  - `harness/decrees.ts`: walks the year's decrees around the highest known number (IMPO publishes out of order) and picks them by title. Checks: amount in figures against amount in words, the period follows the previous one, and the new value is the previous one grown by the IPC in the decree's RESULTANDO.
- **Status.** If every check passes against the official document, the value comes in as `sourced`; if a check fails or can't be done, as `proposed`, and the PR lists what failed (D-022).
- **Evidence.** Each value carries the URL, the sha256 of the fixture and a literal excerpt. CI (`db/evidence.test.ts`) checks the hash against `harness/fixtures/manifest.tsv` and finds the excerpt in the document.
- **Reruns.** Everything is fetched and checked before anything is written, and a value already in `data/` is not added again.
- **End-to-end tests in CI (`harness/e2e.test.ts`).** Each adapter runs as the workflow runs it, against a local server that serves the real official documents, as they are or altered: a new UR month, the January 2027 decrees, a redesigned page, a wrong charset, a login page, 503s, gzip. Whatever it writes must load into Postgres and pass the evidence check. Breaking an adapter on purpose makes the matching test fail.
- **Expiry watch (`harness/expiry.ts`).** A levy whose last period ends within 7 days, or already ended, with nothing after it gets one issue. The issue closes itself once `main` has the next value. Meanwhile the site marks the amount pending (D-019).
- **Workflow (`.github/workflows/harness.yml`).** One job per adapter: the UR daily, the decrees on the 1st and 16th. It validates with `npm test` and `npm run export`, then opens a PR on a branch named after the diff. A maintainer reviews and merges. A separate daily job, the only one allowed to write issues, runs the expiry watch.

Design and the per-source details: `docs/architecture.md` ("Harness") and `docs/sources.md`.

</details>

<details>
<summary><b>What the harness doesn't do yet</b></summary>

As of 2026-12-27. Until each gap is closed, the values it covers are loaded by hand with evidence, and the expiry watch opens an issue when one runs out.

**Sources without an adapter**

| Levy | Why it's missing | Until then |
|---|---|---|
| Court fee (`court-fee`), every four months | Poder Judicial circulars adapter not built. Next value from 2027-05-01; its circular usually comes out in late April | By hand from the circular (PDF and CVE as fixture). January–April 2027 is already loaded |
| CJPPU professional stamps, yearly | CJPPU/DGI adapter not built. The DGI page changes its hash every week with the same values, so it must compare extracted values | By hand. 2027 is already loaded; next change November–December 2027 |
| Notarial montepío, every six months | The Caja Notarial page is behind an affiliate login | By hand: the UR in force times the rate, checked against the Caja's public table. The January 2027 value is pending |
| Registry fees (`registry-*`) | No official DGR source found (issue #4) | Shown as `unconfirmed` from the AEU, a secondary source |
| BPC cross-check with BPS | BPS adapter not built; the decree adapter already loads the BPC from IMPO | None needed for the value; only a second source is missing |

**Limits of what exists**

- **No real new document yet.** The adapters are tested against the 2026 documents and versions of them altered on purpose. The first real ones are December's UR and the January 2027 decrees. If their wording changes, the adapter fails loudly and the value is loaded by hand; it does not write a wrong one.
- **Opening a PR and closing an issue have not run in GitHub Actions yet.** They will with the first new value.
- **The decree walk runs on the 1st and 16th.** A January decree published on the 17th reaches a PR on February 1st; meanwhile the site marks the amount pending. Running `harness` by hand (workflow_dispatch) closes that gap.
- **The court tax IPC check is unconfirmed against two real years.** The 2025 decree wasn't found among IMPO's decrees 1 to 70 of 2025, so the rounding is checked with a built example. If the real 2027 decree rounds differently, its values come in as `proposed`.
- **The walk only looks near the newest number of the current year** (40 back, 15 ahead). A decree published far later than that is missed; the expiry watch still opens its issue.
- **Indices have no status.** A UR outside the variation band, or a BPC that fails a check, can't be `proposed`: the UR is written and the job fails; the BPC is not written and is listed in the PR.
- **Only amounts, brackets and rates expire.** Exemptions and payment methods with an end date are not watched.
- **An adapter failure is a red job, not an issue.** GitHub emails the maintainer; nothing is filed.
- **No LLM fallback**, by design (D-004): when a parser fails, a person reads the document.

</details>

<details>
<summary><b>Database schema</b></summary>

```mermaid
erDiagram
  agency ||--o{ levy : collects
  agency ||--o{ sales_agent : "sells through"
  norm ||--o{ norm_article : has
  norm_article ||--o{ levy : "creates (basis)"
  levy ||--o{ levy_amount : "fixed amounts"
  levy ||--o{ levy_bracket : "scale brackets"
  levy ||--o{ levy_rate : rates
  levy ||--o{ levy_payment : "how it is paid"
  levy ||--o{ levy_exemption : "who is exempt"
  norm |o--o{ levy_amount : "sets value"
  norm |o--o{ levy_bracket : "sets value"
  norm |o--o{ levy_rate : "sets value"
  norm |o--o{ levy_payment : "sets value"
  norm_article |o--o{ levy_exemption : "grants"
  norm ||--o{ economic_index : "fixes UR, BPC"
  procedure ||--o{ procedure_item : "one per cell"
  sheet_heading ||--o{ procedure_item : "column"
  levy |o--o{ procedure_item : "charged in"
  levy_exemption |o--o{ procedure_item : "cell is exempt"
  procedure_item ||--o{ procedure_item_exemption : shows
  levy_exemption ||--o{ procedure_item_exemption : ""
  procedure ||--o{ procedure_gap : "known missing levy"
  levy |o--o{ procedure_gap : ""

  agency {
    text id PK
    text name
    text url
  }
  norm {
    text id PK
    text kind "law, decree, circular, court_rule, resolution, official_table"
    text number
    int year
    date date
    text url
  }
  norm_article {
    text norm_id PK, FK
    text article PK
    text url
    text excerpt
  }
  levy {
    text id PK
    text agency_id FK
    text basis_norm_id FK
    text basis_article FK
    text legal_nature
    text adjustment_period
    text heading
    text_array courts
  }
  levy_amount {
    text levy_id FK
    daterange validity "never overlaps per levy and quantity"
    numeric amount
    numeric quantity
    text source_norm_id FK
    text status "sourced, unconfirmed, proposed"
    jsonb evidence
  }
  levy_bracket {
    text levy_id FK
    daterange validity
    numeric lower
    numeric upper
    numeric amount
    numeric step
    numeric step_amount
    text status
    jsonb evidence
  }
  levy_rate {
    text levy_id FK
    daterange validity
    numeric rate
    text base
    numeric minimum_amount
    numeric minimum_factor
    text base_series
    date base_month
    text status
    jsonb evidence
  }
  levy_payment {
    text levy_id FK
    daterange validity
    text scope
    text method
    text status
    jsonb evidence
  }
  levy_exemption {
    text id PK
    text levy_id FK
    text scope
    text norm_id FK "required if sourced"
    text article FK
    daterange validity
    text status
    jsonb evidence
  }
  economic_index {
    text series PK "UR, BPC, IPC, IMS"
    date effective_month PK
    date reference_month
    numeric value
    text norm_id FK
  }
  sheet_heading {
    text sheet PK "lawyers, notaries, public"
    text heading PK
    int position
    text label
  }
  procedure {
    text id PK
    text sheet
    int position
    text name
    text_array aliases
    text description "AI-drafted, under review"
    text origin "printed, added"
  }
  procedure_item {
    text procedure_id PK, FK
    int position PK
    text heading FK
    text levy_id FK
    numeric quantity
    text applies "sourced, unconfirmed"
    text amount_role "minimum"
    numeric printed_amount
    text_array review
    text note
    text note_kind "condition, scope"
    text exemption_id FK
  }
  procedure_item_exemption {
    text procedure_id PK, FK
    int position PK, FK
    text exemption_id PK, FK
  }
  procedure_gap {
    text procedure_id FK
    text levy_id FK
    text reason "no_source, not_modeled"
    text description
  }
  sales_agent {
    text id PK
    text agency_id FK
    text name
    text address
    text locality
    text department
    numeric latitude
    numeric longitude
    text location_precision "exact, street, locality"
    jsonb evidence
  }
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
