#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# -lt 2 ]]; then
    printf '%s\n' 'Usage: bash infra/verify-postgres-restore.sh NEW_DUMP_FILE [compose arguments...]' >&2
    exit 2
fi

dump_file=$1
shift
scratch="codelearn_restore_$(date -u +%s)_$$"

pg() {
    docker compose "${compose_args[@]}" exec -T postgres sh -ec "$@"
}

compose_args=("$@")
# Use noclobber so a prior backup cannot be overwritten by this drill.
(
    set -o noclobber
    pg 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-privileges' \
        > "$dump_file"
)
test -s "$dump_file"

pg 'createdb -U "$POSTGRES_USER" "$1"' restore-drill "$scratch"
cleanup() {
    pg 'dropdb -U "$POSTGRES_USER" -- "$1"' restore-drill "$scratch"
}
trap cleanup EXIT

pg 'pg_restore -U "$POSTGRES_USER" -d "$1" --exit-on-error --single-transaction --no-owner --no-privileges' \
    restore-drill "$scratch" < "$dump_file"

pg 'psql -U "$POSTGRES_USER" -d "$1" -v ON_ERROR_STOP=1 -c "
    SELECT (SELECT count(*) FROM flyway_schema_history WHERE success) AS migrations,
           (SELECT count(*) FROM course) AS courses,
           (SELECT count(*) FROM account) AS accounts,
           (SELECT count(*) FROM lesson_progress) AS progress_rows,
           (SELECT count(*) FROM submission) AS submissions;"' restore-drill "$scratch"
printf '%s\n' 'Backup restored and schema queried in a disposable database.'
