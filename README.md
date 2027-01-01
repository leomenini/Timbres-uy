<h1 align="center">Timbres UY</h1>

<p align="center">What each Uruguayan stamp duty costs today, and which law backs it.</p>

<p align="center">
  <a href="https://github.com/leomenini/Timbres-uy/actions/workflows/ci.yml"><img src="https://github.com/leomenini/Timbres-uy/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/leomenini/Timbres-uy" alt="License"></a>
  <img src="https://img.shields.io/badge/node-24-339933?logo=nodedotjs&logoColor=white" alt="Node 24">
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 17">
</p>

<p align="center">
  <img src="docs/demo.gif" alt="The site: landing page, a search, a card with the law behind each amount, a pending amount, the official sales agents map, and the phone view" width="900">
</p>

An open public reference of Uruguayan stamp duties and levies (professional, notarial, judicial and registry) for gestores, official stamp sales agents, lawyers, notaries and anyone with a procedure to file. Every amount carries the norm that creates the levy, the norm that sets the amount, its validity period and a status (`sourced`, `unconfirmed` or `proposed`). The data lives as YAML in git; a throwaway PostgreSQL validates it in CI and exports one JSON file for a static site. *Valores vigentes de los timbres uruguayos, cada uno con la ley que lo respalda.*

This is not an official source, and the site is not legal advice. `sourced` means the value comes from an identified official document, not that anyone has confirmed how the law applies to your case (D-022). Check the official source linked to each amount before you rely on it. The short description of each procedure was drafted with AI and is under review; amounts, norms and dates come from official sources with evidence.

## Quick start

Needs Node 24 (through `nvm`), the PostgreSQL 17 binaries and `pdftotext` (poppler-utils). No Docker and no running database service.

```bash
git clone https://github.com/leomenini/Timbres-uy.git && cd Timbres-uy
nvm install
sudo apt install postgresql poppler-utils && sudo systemctl disable --now postgresql
npm ci
```

```bash
npm run export && npm run dev   # validate data/ in a throwaway Postgres, write out/data.json, start the site
```

If a constraint fails, the loader names the file and the row.

## Status

The backend is done and the site is in progress (phase 2). The harness checks IMPO on a schedule and opens PRs with evidence; most amounts changed on 2027-01-01 and arrive as those PRs (phase 5). The site is not deployed yet (phase 4). What is left, with a check for each step, is in [`ROADMAP.md`](ROADMAP.md); the open items are the [issues](https://github.com/leomenini/Timbres-uy/issues), grouped by [milestone](https://github.com/leomenini/Timbres-uy/milestones).

## How it works

<p align="center">
  <a href="docs/architecture.html"><img src="docs/architecture.png" alt="Architecture: IMPO and the Poder Judicial feed the harness adapters, which open pull requests; the maintainer merges into data/ on main; ci.yml loads it into a throwaway PostgreSQL, exports out/data.json and builds the static site" width="900"></a>
</p>

<details>
<summary><b>One true run</b></summary>

- **Sources to PRs.** Scheduled adapters read IMPO and the Poder Judicial, write the new value with its document, validate it and open a PR. They never merge. Sources without an adapter are read by hand.
- **PRs to `main`.** A person reviews each change against its evidence and merges it. An expiry watch opens an issue for each levy about to run out of a value.
- **`main` to the site.** `ci.yml` loads `data/` into PostgreSQL, where the schema rejects overlapping periods and values without a source, checks every evidence hash, exports `out/data.json` and builds the site. The browser picks the value in force for the viewer's date.

Each box:

- **IMPO and Poder Judicial:** IMPO as JSON; Poder Judicial circulars as PDFs, read with `pdftotext`. One request per second per host, 30 s timeout (120 s for a whole law), login pages refused.
- **Other official sources:** CJPPU, DGI, Caja Notarial and BPS. No adapter reads them yet: their documents are read by hand and saved as fixtures.
- **Adapters:** `ur.ts` and `circulars.ts` run daily; `decrees.ts` and `norms.ts` on the 1st and 16th. `ur.ts`, `circulars.ts` and `decrees.ts` write new values into `data/` with their document as a fixture. `norms.ts` rereads every cited norm and article and rewrites the fixtures whose notes or text changed.
- **Expiry watch:** a levy whose last value ends within 7 days with nothing after it gets one issue; the issue closes when `main` has the next value.
- **harness:fixture:** downloads the document, refuses login pages and fake PDFs, records it in `manifest.tsv` and prints the evidence block for the YAML.
- **Pull request:** opened only when `data/` or `harness/fixtures/` changed. If `npm test` or the export fail, it opens as a draft with the log and the job fails.
- **Issues:** one per levy about to run out of a value.
- **Maintainer:** nothing reaches `main` without a person: the harness never merges or publishes.
- **data/ on main:** levies, amounts, brackets, rates, norms, exemptions, indices, procedures and sales agents, in YAML.
- **harness/fixtures/ on main:** the evidence behind each sourced value, and the input of the end-to-end tests.
- **ci.yml checks:** typecheck, `npm test` (database, evidence, export, site, harness), `npm run export`, `npm run build`. Harness PRs don't trigger it: `harness.yml` runs the same checks before opening them.
- **PostgreSQL 17:** started and removed by `scripts/with-ephemeral-pg.sh`. Rejects overlapping validity periods, sourced values without a norm and unknown keys.
- **out/data.json:** full histories with exact amounts.
- **web/dist/:** the Astro site reads `out/data.json` at build time; the browser picks the value in force for today (D-019). There is no deploy yet: hosting is decision D-006, still open.

</details>

The interactive version of the diagram is [`docs/architecture.html`](docs/architecture.html) (open it in a browser). What CI checks, step by step, is in [`CONTRIBUTING.md`](CONTRIBUTING.md#what-ci-checks).

## Usage

| Command | What it does |
|---|---|
| `npm run load` | Load `data/` into a throwaway Postgres and print what it loaded |
| `npm run export` | Same, then write `out/data.json` |
| `npm run pending [YYYY-MM-DD]` | Same, then list the levies without a sourced value on that day (default today), and whether the UR or BPC is missing |
| `npm run dev` / `npm run build` | Site dev server, or static site in `web/dist/` (both read `out/data.json`) |
| `npm test` / `npm run typecheck` | Database, site and harness tests; type check |
| `npm run harness:ur` | Look for a new UR on IMPO |
| `npm run harness:decrees [year]` | Walk IMPO's decrees for the legalizations stamp, the court tax and the BPC |
| `npm run harness:circulars` | Look for a new court fee circular on the Poder Judicial site |
| `npm run harness:norms` | Reread every IMPO norm and article cited in `data/norms.yaml` and report changes |
| `npm run harness:expiry [date]` | List the levies whose value ends within 7 days with nothing after it |
| `npm run harness:fixture <url>` | Save one official document as evidence and print its `evidence` block |

In `out/data.json`, amounts are exact strings (`"742.00"`), dates are inclusive, and `to: null` means no end date yet.

## Details

<details>
<summary><b>One amount, from the law to the card</b></summary>

Every amount on the site leads back to the official document that sets it, and CI checks that trail on every push.

<table>
  <tr>
    <td width="52%" valign="top"><img src="docs/screenshots/card-legal.png" alt="Card for 'Desalojos' with 'Qué ley lo fija' open: each stamp with its agency, validity, the law that creates it and the circular or decree that sets the amount"></td>
    <td valign="top"><img src="docs/screenshots/card-pending.png" alt="Card for 'Carta poder motos': the notarial montepío of 3 UR, $ 1.095, marked with a clock as 'A confirmar'"></td>
  </tr>
</table>

**Left: the court fee of $ 742, traced.**

| Step | For the $ 742 | Lives in |
|---|---|---|
| A law creates the levy | Ley 16.462, art. 149 | `data/norms.yaml` |
| An official document sets the amount | Poder Judicial circular 88/2026: "asciende a $ 742 (pesos uruguayos setecientos cuarenta y dos)" | `data/amounts/court-fee.yaml` |
| The validity comes from that document | 1 September to 31 December 2026 | the same row |
| The evidence is kept | the circular's PDF, its sha256 and its verification code (CVE) | `harness/fixtures/` |
| CI checks it | the hash matches the saved PDF; periods of one levy never overlap; the site shows it as in force only between those dates | `db/evidence.test.ts`, `db/schema.sql`, `web/src/lib/resolve.ts` |

```yaml
- from: 2026-09-01
  to: 2026-12-31
  amount: 742
  source_norm: pj-circular-88-2026
  status: sourced
  evidence:
    url: https://www.poderjudicial.gub.uy/sites/default/files/2026-08/88-2026.pdf
    sha256: d89f8b92c738be681c7c8982c2e64702bc0c19ed692160188ffc8edafe0f80c8
    excerpt: el valor de la "Tasa Judicial" a regir para el cuatrimestre setiembre - diciembre del año en curso asciende a $ 742 (pesos uruguayos setecientos cuarenta y dos)
    validation_code: 0080000316685B34EE1B
```

**Right: an amount the project can't confirm says so.** The montepío for 3 UR, $ 1.095, appears only in the table of the notaries' association (AEU), a secondary source; the Caja Notarial's public table doesn't list 3 UR. The project's own calculation gives the same number ($0{,}19 \cdot 3 \cdot 1921{,}36 = 1095{,}18$), but that still isn't an official document, so it stays `unconfirmed` and the site marks it "A confirmar". The same mark appears on any amount whose status isn't `sourced`, and on any amount whose validity has ended without a new one.

</details>

<details>
<summary><b>Docs</b></summary>

| File | Contents |
|---|---|
| [`docs/legal-framework.md`](docs/legal-framework.md) | Laws, each levy and its status, the change calendar |
| [`docs/data-model.md`](docs/data-model.md) | The `data/` format and the database schema, with its diagram |
| [`docs/sources.md`](docs/sources.md) | Every source's format, pitfalls and test documents |
| [`docs/architecture.md`](docs/architecture.md) | Why static, the site's pages, hosting, the harness design |
| [`docs/decisions.md`](docs/decisions.md) | Every decision, with the alternatives and its status |
| [`docs/sales-agents.md`](docs/sales-agents.md) | Official sales agents: sources, geocoding, map |
| [`docs/glossary.md`](docs/glossary.md) | Domain terms and the fixed English identifiers |
| [`docs/verificaciones-pendientes.md`](docs/verificaciones-pendientes.md) | The manual data review, item by item, each linked to its issue |

The docs are in Spanish.

</details>

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md): how to set up, what a data change must carry, what CI checks and how review works. The project brief for people and AI agents is [`AGENTS.md`](AGENTS.md). To report an outdated amount, open an issue with the official source URL.

## License

Code: [AGPL-3.0-only](LICENSE), with the additional terms in [`timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md`](timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md). Data and docs: Licencia de Datos Abiertos – Uruguay ([`timbres-uy-licenses/LICENSE-DATA.md`](timbres-uy-licenses/LICENSE-DATA.md)).
