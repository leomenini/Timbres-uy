#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
# Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md
#
# Runs a command against a throwaway PostgreSQL cluster, then deletes it.
# Usage: scripts/with-ephemeral-pg.sh <command> [args...]
# PG_BIN overrides the binaries directory (default: newest /usr/lib/postgresql/*/bin).
set -euo pipefail

bin=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
[[ -x $bin/initdb ]] || { echo "PostgreSQL not found: install postgresql or set PG_BIN" >&2; exit 1; }

# Short path on purpose: Unix socket paths are capped at 107 characters.
dir=$(mktemp -d /tmp/pg.XXXXXX)
trap '"$bin/pg_ctl" -D "$dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT

"$bin/initdb" -D "$dir/data" -A trust -U postgres -E UTF8 --locale=C.UTF-8 --no-sync >/dev/null
"$bin/pg_ctl" -D "$dir/data" -l "$dir/log" -w start \
  -o "-k $dir -c listen_addresses= -c fsync=off" >/dev/null || { cat "$dir/log" >&2; exit 1; }

export PGHOST=$dir PGUSER=postgres PGDATABASE=postgres
"$@"
