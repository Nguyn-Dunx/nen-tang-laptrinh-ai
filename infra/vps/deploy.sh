#!/usr/bin/env bash
# Runs on the VPS. Usage: deploy.sh IMAGE_PREFIX TAG REGISTRY_USER < registry-token
# New compose files are expected in ./incoming. A failed release restores the previous one.
set -euo pipefail
umask 077

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
image_prefix=${1:?image prefix}
tag=${2:?tag}
registry_user=${3:-}
wait_seconds=${DEPLOY_WAIT_SECONDS:-240}

[[ $image_prefix =~ ^[a-z0-9.:/_-]+$ ]] || { echo 'Invalid image prefix' >&2; exit 2; }
[[ $tag =~ ^[A-Za-z0-9_.-]+$ ]] || { echo 'Invalid tag' >&2; exit 2; }
[[ -f .env ]] || { echo 'Create .env from infra/vps.env.example first' >&2; exit 2; }
[[ -f incoming/docker-compose.vps.yml ]] || { echo 'Missing incoming release files' >&2; exit 2; }

exec 9> .deploy.lock
flock -n 9 || { echo 'Another deployment is running' >&2; exit 3; }

setting() { sed -n "s/^$1=//p" .env | tail -n 1; }

save_setting() {
    grep -v "^$1=" .env > .env.next || true
    printf '%s=%s\n' "$1" "$2" >> .env.next
    mv .env.next .env
}

release() { # prefix, tag
    IMAGE_PREFIX=$1 TAG=$2 docker compose up -d --wait --wait-timeout "$wait_seconds" --remove-orphans
}

reload_caddy() { docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile < /dev/null; }

old_prefix=$(setting IMAGE_PREFIX)
old_prefix=${old_prefix:-edusky}
old_tag=$(setting TAG)
had_release=false
if [[ -f docker-compose.vps.yml && -n $(docker compose ps -q backend 2> /dev/null || true) ]]; then
    had_release=true
fi

echo "==> Pull $tag"
DOCKER_CONFIG=$(mktemp -d)
export DOCKER_CONFIG
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
if [[ -n $registry_user ]]; then
    docker login "${image_prefix%%/*}" --username "$registry_user" --password-stdin > /dev/null 2>&1 \
        || { echo 'Registry login failed' >&2; exit 4; }
fi
docker pull --quiet "$image_prefix/backend:$tag"
docker pull --quiet "$image_prefix/web:$tag"

if $had_release && [[ -n $(docker compose ps -q --status running postgres 2> /dev/null || true) ]]; then
    echo '==> Back up the database'
    mkdir -p backup
    # shellcheck disable=SC2016
    docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
        < /dev/null > backup/pre-deploy.tmp
    test -s backup/pre-deploy.tmp
    mv backup/pre-deploy.tmp "backup/pre-deploy-$(date -u +%Y%m%dT%H%M%SZ).dump"
    find backup -name 'pre-deploy-*.dump' | sort -r | tail -n +6 | xargs -r rm --
else
    echo '==> No local database is running, skipping the backup'
fi

echo '==> Install release files'
caddy_changed=false
cmp -s incoming/Caddyfile vps/Caddyfile || caddy_changed=true
rm -rf previous
mkdir previous
if $had_release; then
    cp docker-compose.vps.yml vps/Caddyfile previous/
fi
cp incoming/docker-compose.vps.yml docker-compose.vps.yml
# Overwrite in place: the running container bind-mounts this file.
cat incoming/Caddyfile > vps/Caddyfile
chmod 644 vps/Caddyfile

echo "==> Start $tag"
if ! release "$image_prefix" "$tag"; then
    echo "Release $tag did not become healthy" >&2
    IMAGE_PREFIX=$image_prefix TAG=$tag docker compose logs --tail 60 --no-color backend >&2 || true
    if $had_release && [[ -n $old_tag ]]; then
        echo "==> Restore $old_tag" >&2
        cp previous/docker-compose.vps.yml docker-compose.vps.yml
        cat previous/Caddyfile > vps/Caddyfile
        release "$old_prefix" "$old_tag" && echo "Restored $old_tag" >&2
        if $caddy_changed; then
            reload_caddy || true
        fi
    fi
    exit 1
fi
save_setting IMAGE_PREFIX "$image_prefix"
save_setting TAG "$tag"
if ! bash vps/bin/tutor-key.sh backup; then
    echo "::warning::Check Tutor key storage and backup before changing credentials." >&2
fi
if $caddy_changed; then
    reload_caddy
fi

echo '==> Remove older EduSky images'
for name in backend web; do
    docker images --format '{{.Repository}}:{{.Tag}}' "$image_prefix/$name" \
        | grep -vxF -e "$image_prefix/$name:$tag" -e "$image_prefix/$name:$old_tag" \
        | xargs -r docker rmi > /dev/null || true
done

domain=$(setting DOMAIN)
port=$(setting HTTPS_PORT)
port=${port:-443}
if curl --silent --show-error --fail --output /dev/null --retry 8 --retry-delay 5 --retry-all-errors \
    --resolve "$domain:$port:127.0.0.1" "https://$domain:$port/api/v1/health"; then
    echo "==> $tag is live at https://$domain"
else
    echo "::warning::$tag is healthy, but https://$domain is not answering. Check DNS, ports 80/443 and Caddy logs."
fi
