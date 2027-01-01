# Contributing to Timbres UY

Timbres UY shows what each Uruguayan stamp duty costs today and which norm backs it. A wrong amount on this site costs someone money at a counter, so every change is reviewed against an official document. This file explains how to set up the project, what a good change looks like, and what CI checks before anything reaches `main`.

The project rules, for people and for AI agents, are in [`AGENTS.md`](AGENTS.md) (identical to `CLAUDE.md`). Read it before your first change.

## Set up

You need Node 24 (`nvm install` reads `.nvmrc`), the PostgreSQL 17 binaries and `pdftotext` (poppler-utils). The system service is not used: every command starts a throwaway cluster and removes it when it ends.

```bash
sudo apt install postgresql poppler-utils && sudo systemctl disable --now postgresql   # Debian or Ubuntu
nvm install && npm ci
npm test                  # database, site and harness tests on a throwaway Postgres
npm run export && npm run dev   # out/data.json, then the site on localhost
```

## Where things are

| Path | What it holds |
|---|---|
| `data/` | The source of truth, in YAML: levies, amounts, norms, exemptions, procedures, sales agents |
| `db/` | `schema.sql`, the loader (`data/` into Postgres) and the export (Postgres into `out/data.json`) |
| `web/` | The static site (Astro) |
| `harness/` | The adapters that look for new official values, and `fixtures/`, the official documents kept as evidence |
| `docs/` | The detail, in Spanish: sources, legal framework, data model, decisions, glossary |

## Ways to help

| You know | You can |
|---|---|
| Uruguayan procedures (gestores, lawyers, notaries) | Report a procedure the site gets wrong, or check an open item against the official source |
| Where an official source lives | Find the DGR's official registry fees (issue #4), or the norm behind the 19 % montepío rate |
| TypeScript | Write an adapter for a source the harness doesn't read yet, with its fixtures and end-to-end cases |
| Web design and accessibility | Review the site on a phone and with a screen reader |

The open items are the [GitHub issues](https://github.com/leomenini/Timbres-uy/issues), grouped by phase in [`ROADMAP.md`](ROADMAP.md). To report an outdated amount, open an issue with the URL of the official document that has the new value.

## Changing data

An amount on the site is only as good as the document behind it.

- **Every amount has a norm, a validity period and a status.** `sourced` means it comes from an identified official document. `unconfirmed` means there is no official source yet. `proposed` is a value waiting for review. There is no `verified`: nobody on the project can confirm how the law applies to a case.
- **Official sources first.** IMPO, the Poder Judicial, the CJPPU, the DGI, the Caja Notarial, the BPS and the decrees on Presidencia. A trade body (AEU) or a project that redistributes official texts (Uruleyes) can point you to a source, but on its own it leaves the amount `unconfirmed`.
- **The validity comes from the law or the decree,** never from the circular that announces it.
- **Keep the document.** `npm run harness:fixture <url>` saves an official document into `harness/fixtures/`, records it in `manifest.tsv` and prints the `evidence` block to paste into the YAML. From private or trade sources, keep only the value, the URL, the date and the hash.
- **Use typed fields, not notes.** If a reason repeats, it becomes a field. The load fails when the same note appears three times in a sheet.
- **Never invent law numbers, articles or amounts.** If you can't find the source, leave the value `unconfirmed` and open an issue.

Read [`docs/legal-framework.md`](docs/legal-framework.md) before changing an amount, and [`docs/data-model.md`](docs/data-model.md) before changing the format.

### What a data PR carries

A PR that touches `data/amounts/` has the evidence in its description, in Spanish: URL, document hash, a literal excerpt and a before/after table. This is the one for the 2027 general filing stamp:

```
Fuente: https://www.cjppu.org.uy/download.php?m=timgrs&i=102 (tabla de la CJPPU, comparativo 2027)
sha256: 5d077e9a36491402d06f18407d54b0b8c4f4ceed9504623730d863bb0ab9161e
Extracto: "Cada ESCRITO O ACTA otorgado por un profesional en el ejercicio de su profesión que se presente o formule ante órganos públicos estatales o no, y tribunales arbitrales"

| Gravamen | Antes | Después | Vigencia |
|---|---|---|---|
| cjppu-general-filing | $ 270 | $ 290 | 2027-01-01 a 2027-12-31 |
```

## What CI checks

`ci.yml` runs on every pull request and on every push to `main`. A change that fails any step doesn't get merged.

| Step | What it catches |
|---|---|
| `npm run typecheck` | Type errors in the loader, the export, the harness and the site |
| `npm test`, database | `data/` must load into PostgreSQL 17: no overlapping validity periods for a levy, no `sourced` value without a norm, no unknown keys, exact amounts, brackets that don't overlap, indices whose reference month comes before their effective month (the UR trap), exemptions that cite a loaded article, sales agents inside Uruguay with their source |
| `npm test`, evidence | Every `sourced` value whose document is a fixture matches the fixture's sha256, and its excerpt appears in the document |
| `npm test`, export | The JSON keeps full histories, inclusive dates and exact amounts as strings; computed amounts (montepío, vicésima minimum) follow their documented rule |
| `npm test`, site | The value in force for a date, the pending marks, the court tax brackets, search ranking and the URL state |
| `npm test`, harness | Each adapter parses real official documents, refuses login pages and fake PDFs, and its command line writes the right files against a local server with real and altered documents (`harness/e2e.test.ts`) |
| `npm run export` | `out/data.json` can be generated |
| `npm run build` | The site builds from that JSON |

### What the harness checks before opening a PR

`harness.yml` runs the adapters on a schedule (the UR and the court fee circulars daily; the decrees and the norms check on the 1st and the 16th). When an adapter finds something new, it writes the value and its document, runs `npm test` and `npm run export`, and opens a PR with the evidence. It never merges. If the checks fail (for example, a law changed on IMPO and the data still cites the old document's hash), the PR opens as a draft with the log, and the job fails so the problem is visible. If the adapter itself fails, the workflow opens one issue for that adapter with the last lines of its log, comments on it when it fails again, and closes it once the adapter runs cleanly. A separate daily job opens one issue per levy about to run out of a value, and closes it once `main` has the next one.

## Tests

`npm test` runs everything on a throwaway Postgres. To add a case for an adapter, save the real document with `npm run harness:fixture <url>` and use it in `harness/e2e.test.ts`: real documents as they are, and altered copies for the failures.

## Review

- One branch and one PR per task.
- Nobody reviews their own PR. A maintainer merges.
- A change to the schema or to an accepted decision in [`docs/decisions.md`](docs/decisions.md) needs a discussion issue first.

## Conventions

- Code, schema, data keys and file names in English, using the translations in [`docs/glossary.md`](docs/glossary.md). Docs, the site and PR descriptions in Rioplatense Spanish.
- Every source file starts with `SPDX-License-Identifier: AGPL-3.0-only` and a line pointing to `timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md`.
- No secrets in the repo. Workflows use `pull_request`, never `pull_request_target`, and declare minimal permissions.
- Nothing personal in the repo.

## License

Code under [AGPL-3.0-only](LICENSE) with the additional terms in [`timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md`](timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md). `data/` and `docs/` under the [Licencia de Datos Abiertos – Uruguay](timbres-uy-licenses/LICENSE-DATA.md).
