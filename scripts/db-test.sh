#!/usr/bin/env bash
# Lokālais datubāzes tests: pārveido vaibo_test un palaiž supabase/test.sql.
# Secība: schema.sql, migrations/*_core.sql, migrations/*_stickers.sql, seed.sql, test.sql.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PG_BIN=/opt/homebrew/opt/postgresql@16/bin
PG_HOST=localhost
PG_PORT=54329
PG_USER=postgres
DB_NAME=vaibo_test
SOCKET_DIR=/Users/kalvis/Sites/vaibo/.pgdata

if ! "$PG_BIN/pg_isready" -q -h "$PG_HOST" -p "$PG_PORT"; then
  echo "PostgreSQL nedarbojas, palaižu..."
  mkdir -p "$SOCKET_DIR"
  (cd "$ROOT" && "$PG_BIN/pg_ctl" -D .pgdata -o "-p $PG_PORT -k $SOCKET_DIR" -l "$SOCKET_DIR/pg.log" -w start)
fi

psql_admin() {
  "$PG_BIN/psql" -X -q -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d postgres -v ON_ERROR_STOP=1 "$@"
}

psql_test() {
  "$PG_BIN/psql" -X -q -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d "$DB_NAME" "$@"
}

psql_admin -c "drop database if exists $DB_NAME with (force)" -c "create database $DB_NAME"

apply() {
  echo "== $1"
  psql_test -v ON_ERROR_STOP=1 -f "$1"
}

apply "$ROOT/supabase/schema.sql"
for f in "$ROOT"/supabase/migrations/*_core.sql "$ROOT"/supabase/migrations/*_stickers.sql; do
  [ -e "$f" ] && apply "$f"
done
apply "$ROOT/supabase/seed.sql"

echo "== $ROOT/supabase/test.sql"
OUT="$(mktemp)"
trap 'rm -f "$OUT"' EXIT
psql_test -f "$ROOT/supabase/test.sql" 2>&1 | tee "$OUT"

FAILS="$(grep -E '^[ tf|]+$' "$OUT" | grep -c 'f' || true)"
ERRORS="$(grep -c 'ERROR:' "$OUT" || true)"
# Pārtraukta transakcija nozīmē, ka testi pēc kļūdas neizdrukāja rezultātu. Bez šīs pārbaudes tie izskatītos zaļi.
ABORTED="$(grep -c 'current transaction is aborted' "$OUT" || true)"
echo
echo "Kopsavilkums: f rezultāti: $FAILS, pārtrauktas transakcijas: $ABORTED, ERROR rindas: $ERRORS (kļūdas testos ar 'jābūt kļūdai' ir gaidītas)"
if [ "$FAILS" -gt 0 ] || [ "$ABORTED" -gt 0 ]; then
  exit 1
fi
