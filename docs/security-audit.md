# Auditoría de seguridad (diciembre 2026)

Informe generado con la skill `security-audit` de Cloudflare, sobre el commit `ed5f8ab`. Se publica tal cual salió, en inglés, como evidencia; solo se quitaron rutas de la máquina local.

| Hallazgo | Estado |
|---|---|
| 1.1 `F-8bf27eec68`: clave de PGDG sin verificar en CI | Corregido en `3ec1caf`: la clave está en `.github/keys/`, con la huella verificada contra postgresql.org y contra el paquete `postgresql-common` de Debian |
| 1.2 `X-9fa5892f6d`: inyección SQL por claves de YAML | Corregido en `d02b5a3`: los nombres de columna se citan con `escapeIdentifier` |
| 2.1 `F-73d7102b28`: URLs sin esquema obligatorio | Corregido en `0875fef`: dominios `web_url` y `evidence` exigen `http(s)://` |
| 3.1 `X-b3a2e6b929`: `link()` del prototipo sin chequeo de esquema | Pendiente para la fase 2: el sitio solo enlaza `http(s)` |
| 3.2 `L-003`: el export omitía `quantity` | No era de seguridad; corregido en `431afa5`, posterior al commit auditado |

---

# Security Audit Report — `timbres-uy`

- **Audit date:** 2026-12-21 / 2026-12-22
- **Reviewed commit:** `ed5f8ab578f811394d2c391ddba1a3f54f448bd7`
- **Skill:** `security-audit` (`095116d14429`, full unit-review workflow)
- **Models:**
  - `gemini-4-carbon-medium`: Unit review (`u001`–`u010`), Unit second check (`check-001`), Cross-unit pass round 1 (`x001`)
  - `claude-opus-5-5-medium`: Cross-unit second check (`check-001`), `yaml` dependency parser pass (`p001`), Chain step (`c001`)
- **Summary:** **2 confirmed findings** (`0` critical, `0` high, `0` medium, `2` low), **1 primitive**, **1 refuted candidate**, **0 OSV dependency advisories** across 40 locked packages, **0 multi-step chains**, **4/4 stated invariants verified**.

---

## 1. Confirmed Findings

### 1.1 `F-8bf27eec68` (also `X-fc26944533`) — PostgreSQL APT signing key downloaded in CI without fingerprint or checksum verification

- **Severity:** `low` · **Confidence:** `high` · **Category:** `unverified-build-input` (`CWE-494`)
- **Location:** `.github/workflows/ci.yml:34-39`
- **Second check:** `confirmed` (`low` in unit second check; noted as TLS-hardening / `refuted` in cross-unit duplicate `X-fc26944533` because `final-report.cjs` retains a finding whenever any second check confirms it)
- **Attacker:** An attacker who compromises `www.postgresql.org` / `apt.postgresql.org` distribution infrastructure or intercepts traffic to it without possessing the offline PGDG release-signing private key.
- **Path:**
  1. `https://www.postgresql.org/media/keys/ACCC4CF8.asc` response downloaded via `curl` and written unverified to `/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc` (`.github/workflows/ci.yml:34`).
  2. Trusted via APT `[signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc]` (`.github/workflows/ci.yml:35-36`).
  3. Root package installation and execution via `sudo apt-get update`, `sudo apt-get install -y -qq postgresql-17`, and `postgres` execution (`.github/workflows/ci.yml:37-39, 43-44`).
- **Missing control:** The workflow does not verify the downloaded OpenPGP key against a pinned SHA-256 digest or full 40-hex-character OpenPGP fingerprint before trusting it as an APT `signed-by` root.
- **Impact & blast radius (`other-users`):** An attacker controlling both the served key and APT metadata gains root code execution in the GitHub Actions CI runner, allowing CI validation check falsification or main-branch `npm` cache poisoning. Severity is `low` because the job runs with `permissions: contents: read`, `persist-credentials: false`, holds no secrets, and does not publish `out/data.json`.
- **Recommended fix:** Verify a pinned SHA-256 digest of `/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc` with `sha256sum -c` immediately after downloading it at `.github/workflows/ci.yml:34` (or commit the verified `.asc` key in the repository) before running `apt-get update`.

---

### 1.2 `X-9fa5892f6d` (also unit primitive `F-9fa5892f6d`) — SQL injection via unvalidated YAML keys in `insert()`

- **Severity:** `low` (reported `medium`) · **Confidence:** `high` · **Category:** `sql-injection`
- **Location:** `db/load.ts:64-68` (against superuser cluster in `scripts/with-ephemeral-pg.sh:17,21`)
- **Second check:** `confirmed` (`low` in cross-unit second check; classified as `primitive` in unit second check)
- **Attacker:** An external contributor submitting a data-only pull request to `data/*.yaml` (evaluated locally by a reviewer or agent) or a future automated source adapter writing untrusted keys into YAML.
- **Path:**
  1. `data/*.yaml` mapping keys read via `readData()` (`db/load.ts:45-59`).
  2. Spread into row objects in `load()` (`db/load.ts:76-136`).
  3. `Object.keys(row)` interpolated raw into ``insert into ${table} (${cols.join(', ')}) values (...)`` at `db/load.ts:65-68`.
  4. Executed against the ephemeral local PostgreSQL superuser (`postgres`, `trust` auth) started by `scripts/with-ephemeral-pg.sh:17,21`.
- **Missing control:** `insert()` at `db/load.ts:65-66` neither validates column names against an identifier allowlist/regex nor escapes them as SQL identifiers (`db.escapeIdentifier(col)`) before building the SQL query string.
- **Impact & blast radius (`other-users`):** Arbitrary single-statement SQL execution as the PostgreSQL superuser on the machine running `npm run load` / `npm test` / `npm run export` (e.g. via a YAML key like `id) select $1::text, pg_read_file(...) --`). Enables arbitrary local file reads via `pg_read_file()` (leaked through thrown error messages at `db/load.ts:70,158`) and arbitrary file writes as the host user via `lo_from_bytea()` / `lo_export()`. Severity is `low` because YAML key payloads are visible in git diffs and checking out/running an untrusted PR locally without restricting changes to `data/` already runs repo code.
- **Recommended fix:** Validate every key in `Object.keys(row)` against `/^[a-z_]+$/` (or quote identifiers with `db.escapeIdentifier(col)`) inside `insert()` at `db/load.ts:65-66` before constructing `sql`.

---

## 2. Security Primitives

Real weaknesses confirmed in source that cannot be exploited alone today, but become exploitable once planned components (Phase 2 frontend or Phase 3 harness) land:

### 2.1 `F-73d7102b28` (also `X-73d7102b28`, leads `L-001`, `L-004`–`L-007`, `L-009`) — Missing URL scheme constraints in `db/schema.sql` allow `javascript:` / `data:` URIs in exported JSON

- **Severity:** `low` · **Location:** `db/schema.sql:11, 16, 23, 51, 71, 93, 121` (exported via `db/export.sql` to `out/data.json`)
- **Second check:** `primitive` (both unit and cross-unit second checks)
- **Weakness:** `agency.url`, `norm.url`, `norm_article.url`, and all `evidence` JSONB columns (`check (evidence ? 'url')` on `levy_amount`, `levy_bracket`, `levy_payment`, `levy_rate`) check only presence/non-nullity, without enforcing an `^https?://` URI scheme.
- **Would need:** (1) An automated source-watching harness, external `data/*.yaml` PR merged without catching the scheme, or untrusted upstream metadata feeding `url` / `evidence.url`, paired with (2) a shipped web frontend rendering those URLs into `<a href="...">` without an `http:`/`https:` scheme allowlist (as the unreferenced prototype `web/prototypes/shared.js:97-109` currently does).
- **Would give:** Stored XSS in the consuming static site when a visitor clicks a rendered `javascript:` link from `out/data.json`.
- **Recommended fix:** Enforce `check (url ~ '^https?://')` on `agency.url`, `norm.url`, and `norm_article.url`, and `check (jsonb_typeof(evidence->'url') = 'string' and (evidence->>'url') ~ '^https?://')` on all `evidence` columns in `db/schema.sql`, plus enforce an `http:`/`https:` allowlist in the Phase 2 frontend link helper.

---

## 3. Refuted & Non-Security Items

### 3.1 `X-b3a2e6b929` (leads `L-008`, `L-010`) — Missing URL scheme validation in `web/prototypes/shared.js` `link()`

- **Location:** `web/prototypes/shared.js:33, 97-109`
- **Verdict:** `refuted` (as an active vulnerability)
- **Reason:** `link()` only HTML-escapes `[&<>"]` via `esc()` (`web/prototypes/shared.js:33`) and does not check the URL scheme before writing `<a href="${esc(url)}">`. However, `web/prototypes/shared.js` is an unreferenced design prototype: no HTML file, `package.json` script, build step, or workflow loads or deploys it. Keep in mind: do not copy `link()` into the Phase 2 Astro frontend without adding an `https?://` scheme check.

### 3.2 `L-003` — Functional data-export observation (not a security defect)

- **Location:** `db/export.sql:55-73` vs `db/sheets.sql:35`
- **Verdict:** `no-defect` (functional note)
- **Detail:** `db/export.sql:61` omits `la.quantity` when serializing `levies[].amounts`, so quantity-keyed rows from `data/amounts/notarial-montepio.yaml` export as six entries for the same validity range without their `quantity` discriminator in `levies[].amounts` (note that `sheets` in `db/sheets.sql:35` joins `a.quantity = c.quantity` and resolves cells accurately).

---

## 4. Stated Invariants & Pass Results

### 4.1 Stated Invariants Checked (Cross-Unit Round 1)
- **`I-001` (`no-defect`, `scripts/with-ephemeral-pg.sh:15-19`):** Ephemeral Postgres runs Unix-socket-only (`-c listen_addresses=`) inside a `0700` `mktemp -d` directory (`-k "$dir"`) and shuts down + deletes `$dir` on `EXIT`.
- **`I-002` (`no-defect`, `db/load.ts:149`, `.github/workflows/ci.yml:12,23`):** No hardcoded keys, tokens, or passwords in code or config; CI uses `permissions: contents: read` and `persist-credentials: false`. (`validation_code` values in `data/amounts/court-fee.yaml` and `data/payments/wills-and-legalizations-stamp.yaml` are public Poder Judicial circular verification codes.)
- **`I-003` (`no-defect`, `AGENTS.md:175`):** Identifier translation convention (`docs/glossary.md`) verified as a non-security naming rule.
- **`I-004` (`no-defect`, `data/amounts/notarial-montepio.yaml:8`, `harness/fixtures/manifest.tsv`):** No private or trade-body (AEU / law-firm) documents are committed under `harness/fixtures/`; AEU references in `data/amounts/notarial-montepio.yaml` store only value, URL, capture timestamp, and SHA-256 hash.

### 4.2 Additional Passes
- **OSV Dependency Check (`scan-deps.cjs`):** `40` locked public npm packages in `package-lock.json` queried against `api.osv.dev` → **`0` advisories** (`dependency reachability`: nothing to run).
- **Dependency Parser Pass (`p001`, `yaml@2.9.1`):** Audited `db/load.ts:24-26` against unpacked `yaml@2.9.1` source → **`0` new findings**. `parse(text, { schema: 'failsafe' })` parses all scalars as strings (preventing type-coercion / float rounding), enforces `maxAliasCount: 100` against billion-laughs alias expansion, and uses `Object.defineProperty` on prototype collisions.
- **Chain Step (`c001`):** Evaluated combinations across confirmed findings and primitives → **`0` exploitable multi-step chains**.
- **Variant Search & History Lens:** `0` prompts needed (no `medium`+ confirmed findings; no prior security-fix commits in git history).
- **Not Applicable (`advise.cjs`):** Cross-Unit Round 2 (`0` unresolved items), Lifecycle pass (`0` session/token/grant files), Entry-point pass (`0` HTTP/RPC routes).

### 4.3 Coverage & Harness Disclosures
- **Files skipped by unit planner (`large data file`):**
  1. `Kiosco Orión_ valores de timbres, 2º semestre 2026.html`
  2. `data/exemptions.yaml`
- **No threat model file (`THREAT-MODEL.md`):** Reviewers inferred attackers directly from the codebase (untrusted external PR authors, upstream data sources, local multi-user hosts, and CI supply-chain/network adversaries).
- **Delegation harness note:** Agents ran read-only inside `agy --sandbox` (writes, network, MCP, and user-profile directories blocked; temporary and system paths outside the user's home remain readable on Linux).
