#!/usr/bin/env bash
# Run from the VPS Compose directory. Never print either the file or the environment.
set -euo pipefail
umask 077
dir="${HOME:?}/.config/edusky"
backup="$dir/tutor.key"
valid() { [[ ! -L $1 && -f $1 && $(wc -c < "$1") == 64 ]] && LC_ALL=C grep -Eq '^[0-9a-f]{64}$' "$1"; }

case "${1:-}" in
  backup)
    if docker compose exec -T backend sh -c 'test -n "$APP_TUTOR_CONFIG_SECRET"' </dev/null; then
      echo 'Tutor uses the operator-managed secret. Keep its original backup.'
      exit 0
    fi
    mkdir -p "$dir"
    chmod 700 "$dir"
    tmp=$(mktemp "$dir/.tutor.XXXXXXXX")
    trap 'rm -f "$tmp"' EXIT
    docker compose exec -T backend sh -ec 'test -f "$TUTOR_KEY_FILE" && test ! -L "$TUTOR_KEY_FILE"; cat "$TUTOR_KEY_FILE"' </dev/null > "$tmp"
    valid "$tmp" || { echo 'Tutor key unavailable. Check recovery status.' >&2; exit 1; }
    if [[ -e $backup || -L $backup ]]; then
      valid "$backup" && cmp -s "$backup" "$tmp" || { echo 'Tutor key mismatch. Preserving previous backup.' >&2; exit 1; }
    else
      ln "$tmp" "$backup"
    fi
    chmod 600 "$backup"
    echo 'Tutor key backup verified.'
    ;;
  restore)
    valid "$backup" || { echo 'Missing or invalid backup.' >&2; exit 1; }
    docker compose run --rm -T --no-deps --entrypoint sh backend -ec '
      test -z "$APP_TUTOR_CONFIG_SECRET"
      test -n "$TUTOR_KEY_FILE"
      test ! -e "$TUTOR_KEY_FILE"
      umask 077
      tmp=$(mktemp "$TUTOR_KEY_FILE.XXXXXXXX")
      trap "rm -f -- \"$tmp\"" EXIT
      cat > "$tmp"
      test "$(wc -c < "$tmp")" -eq 64
      ln "$tmp" "$TUTOR_KEY_FILE"
    ' < "$backup"
    docker compose up -d --no-deps --force-recreate --wait backend
    ;;
  *) echo 'Usage: bash tutor-key.sh backup|restore' >&2; exit 2 ;;
esac
