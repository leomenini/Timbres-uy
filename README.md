# Timbres UY

Current Uruguayan revenue stamp (timbre) values, each linked to the law that sets it and kept up to date from official sources.

*Valores vigentes de los timbres uruguayos, cada uno con la ley que lo respalda.*

**Status:** in development. The data model and backend come first; the site and the harness that watches official sources come next.

## How it works

```
data/*.yaml → PostgreSQL in CI (validates) → JSON → static site
```

Every amount carries the norm that sets it, its validity period and a status (`verified`, `unconfirmed` or `proposed`). A scheduled GitHub Action will watch official sources and open PRs with evidence; a human merges them.

## Docs

- `AGENTS.md` / `CLAUDE.md`: project brief for contributors and AI agents.
- `docs/`: sources, legal framework, data model and decisions (in Spanish).

## Disclaimer

This is not an official source. Check the official source linked to each amount before relying on it.

## License

Code: AGPL-3.0-only, with the additional terms in `timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md`. Data and docs: Licencia de Datos Abiertos – Uruguay (`timbres-uy-licenses/LICENSE-DATA.md`).
