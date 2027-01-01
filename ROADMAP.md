# Roadmap

What is done, what is next, and what has to be true before each step counts as finished. Each open phase is a [GitHub milestone](https://github.com/leomenini/Timbres-uy/milestones) that groups its issues. Tick a box in the same PR that finishes it.

Phases are numbered by when they were planned. The harness (phase 3) was brought forward so the first real cycle (phase 5) would be its first real test, so the phases overlap.

| Phase | What | Status |
|---|---|---|
| 0 | Research: sources, legal framework, data model | Done |
| 1 | Backend: schema, `data/` loaded from the printed sheet, CI with a throwaway Postgres, JSON export | Done (2026-12-22) |
| 2 | [Site](https://github.com/leomenini/Timbres-uy/milestone/1) | In progress |
| 3 | [Harness](https://github.com/leomenini/Timbres-uy/milestone/2) | Core running since 2026-12-27; other sources pending |
| 4 | [Deploy and private beta](https://github.com/leomenini/Timbres-uy/milestone/3) | Not started |
| 5 | [First real cycle (2027-01-01)](https://github.com/leomenini/Timbres-uy/milestone/4) | In progress |

## Phase 2: Site

Built:

- [x] Search by name, alias and any word, with suggestions
- [x] Filters, and the view kept in the URL
- [x] Cards with conditions, exemptions, gaps and the norms behind each amount
- [x] The value in force picked in the browser with the viewer's date, and pending values marked (D-019)
- [x] UR and BPC charts
- [x] Map of the official sales agents
- [x] Light and dark mode

Before anyone outside sees it:

- [ ] Every procedure card shows every levy it carries, or says which one is missing: [#18](https://github.com/leomenini/Timbres-uy/issues/18), [#19](https://github.com/leomenini/Timbres-uy/issues/19)
- [ ] The amounts the site shows today are checked against their source: montepío [#13](https://github.com/leomenini/Timbres-uy/issues/13), notarial acts [#14](https://github.com/leomenini/Timbres-uy/issues/14), lawyers' rows [#15](https://github.com/leomenini/Timbres-uy/issues/15), criminal proceedings [#16](https://github.com/leomenini/Timbres-uy/issues/16), public rows [#17](https://github.com/leomenini/Timbres-uy/issues/17), vicésima [#20](https://github.com/leomenini/Timbres-uy/issues/20), court fee and court tax [#21](https://github.com/leomenini/Timbres-uy/issues/21), UR series [#22](https://github.com/leomenini/Timbres-uy/issues/22)
- [ ] An official source for the registry fees ([#4](https://github.com/leomenini/Timbres-uy/issues/4)), or the cards say they are unconfirmed
- [ ] The texts the site shows are checked: notes and exemption scopes [#23](https://github.com/leomenini/Timbres-uy/issues/23), descriptions and aliases [#24](https://github.com/leomenini/Timbres-uy/issues/24)
- [ ] Every `sourced` value traces to a saved document: [#25](https://github.com/leomenini/Timbres-uy/issues/25), review codes [#26](https://github.com/leomenini/Timbres-uy/issues/26)
- [ ] Beta test with real cases and edge cases: searches, filters, phone, dark mode, the January gap
- [ ] Review on a phone and with a screen reader
- [ ] The 101 sales agents placed at their locality's centre are geocoded to their address, and the locality selector merges name variants: [#27](https://github.com/leomenini/Timbres-uy/issues/27), [#28](https://github.com/leomenini/Timbres-uy/issues/28)

## Phase 3: Harness

Built:

- [x] UR adapter (IMPO table, daily)
- [x] Decrees adapter: legalizations stamp, court tax and BPC (IMPO, on the 1st and 16th)
- [x] Norms check: every IMPO norm and article cited in `data/norms.yaml`, compared with its fixture (on the 1st and 16th)
- [x] Expiry watch: one issue per levy about to run out of a value, closed when `main` has the next one
- [x] `harness:fixture`: one official document saved as evidence
- [x] End-to-end tests with real and altered documents
- [x] A PR whose checks fail opens as a draft with the log

Next:

- [ ] The first PR opened by the harness in GitHub Actions, reviewed and merged (December UR or a January decree)
- [x] Poder Judicial circulars adapter for the court fee (daily; the next value is from 2027-05-01, its circular usually comes out in late April)
- [ ] CJPPU and DGI adapter for the professional stamps, before November 2027 (compare extracted values, not the page hash)
- [ ] BPS cross-check of the BPC
- [x] An adapter failure opens an issue (one per adapter, closed when it passes again), not only a red job
- [x] The expiry watch also covers payment methods with an end date
- [ ] The expiry watch covers exemptions (needs a field for an exemption that ended for good, a schema change that needs a discussion issue first)
- [x] `www.gub.uy/tramites/` accepted by `harness:fixture`, so procedure pages can be kept as evidence

Not planned: the notarial montepío page is behind an affiliate login, so it stays a manual load checked against the Caja Notarial's public table.

## Phase 4: Deploy and private beta

Procedure, costs and launch checklist: [`docs/deployment.md`](docs/deployment.md). Estimated cost: USD 0 per month on the free subdomain; about USD 10 per year with a .com (D-007).

- [x] Decide the hosting (D-006): Cloudflare Pages, free plan, Direct Upload
- [ ] Decide where the beta runs: a Cloudflare preview behind Access (private) or GitHub Pages (public link)
- [ ] Cloudflare account, the `timbres-uy` Pages project, and an API token with only Cloudflare Pages: Edit (Leo)
- [ ] GitHub environment `production`, restricted to `main`, with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
- [ ] `deploy.yml` publishes on push to `main`, only after `ci.yml` passes on that commit (`workflow_run`, actions pinned by SHA, never on PRs)
- [ ] A free subdomain for the beta; the domain (D-007) can wait
- [ ] `noindex` during the beta
- [ ] A visible "beta, data under review" notice
- [ ] Phase 2's "before anyone outside sees it" list is done
- [ ] A few trusted gestores, lawyers and notaries test it with real cases; each error becomes an issue
- [ ] Production launch: decide the domain (D-007) and add it in Pages, remove `noindex` and the beta notice, deploy to the production branch, and check the live site (checklist in `docs/deployment.md`)
- [ ] Rollback tested once from the Pages dashboard

## Phase 5: First real cycle (2027-01-01)

Seven levies have no value in force from 2027-01-01. Until each one has its new value, the site marks it pending.

- [ ] Court tax ([#6](https://github.com/leomenini/Timbres-uy/issues/6))
- [ ] Court tax, eviction demand ([#7](https://github.com/leomenini/Timbres-uy/issues/7))
- [ ] Court tax, matters without a monetary estimate ([#8](https://github.com/leomenini/Timbres-uy/issues/8))
- [ ] Court tax, matters without a monetary estimate, Juzgados de Paz ([#9](https://github.com/leomenini/Timbres-uy/issues/9))
- [ ] Court tax, rent payment demand ([#10](https://github.com/leomenini/Timbres-uy/issues/10))
- [ ] Notarial montepío, loaded by hand from the Caja Notarial table once the December UR is out ([#11](https://github.com/leomenini/Timbres-uy/issues/11))
- [ ] Wills and legalizations stamp ([#12](https://github.com/leomenini/Timbres-uy/issues/12))
- [ ] December's UR
- [ ] Each real decree saved as a fixture and used as a test case
