#!/usr/bin/env bash
# Plays through deploy/site with a throwaway registry and website next to
# whatever else runs on this machine. Needs docker and compose.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
id=sitetest$$
port=$((20000 + $$ % 10000))
repo=localhost:$port/$id
work=$(mktemp -d)
export SITE_STATE=$work/state
site=$work/deploy/site

cleanup() {
  docker rm -fv "$id-web" "$id-neighbour" "$id-registry" > /dev/null 2>&1 || true
  docker network rm "${id}_default" > /dev/null 2>&1 || true
  docker volume rm "$id-data" > /dev/null 2>&1 || true
  docker images --format '{{.Repository}}:{{.Tag}}' | grep "$id" | xargs -r docker rmi > /dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

ok() { echo "ok    $*"; }
fail() { echo "FAIL  $*"; exit 1; }
sha() { printf '%012x%028d' "$1" 0; } # stands in for a commit
page() { docker exec "$id-web" wget -qO- http://127.0.0.1:3000/; }
shows() { [ "$(page)" = "$1" ] || fail "the website shows '$(page)' instead of '$1'"; }

# What the shared workflow does: only a finished build is pushed
build() { # number, command
  printf 'FROM busybox:1.37\nLABEL org.opencontainers.image.revision=%s\nRUN mkdir /www && echo v%s > /www/index.html\nCMD %s\n' \
    "$(sha "$1")" "$1" "$2" | docker build -q -t "$repo:main" - > /dev/null && docker push -q "$repo:main" > /dev/null &&
    docker rmi "$repo:main" > /dev/null
}
good='["httpd","-f","-p","3000","-h","/www"]'

mkdir -p "$work/deploy/sites" "$work/project"
cp "$here/site" "$work/deploy/"
cat > "$work/deploy/sites/probe.conf" <<CONF
IMAGE=$repo RUN_AS=$id-web:latest PROJECT_DIR=$work/project SERVICE=web CONTAINER=$id-web HEALTH_SECONDS=15
before_update() { [ ! -e $work/block ]; }
CONF
cat > "$work/project/docker-compose.yml" <<YAML
name: $id
services:
  web:
    image: $id-web:latest
    container_name: $id-web
    init: true
    restart: unless-stopped
    volumes: ["data:/data"]
  neighbour:
    image: busybox:1.37
    container_name: $id-neighbour
    init: true
    command: sleep 3600
volumes:
  data: { name: $id-data }
YAML

docker run -d --name "$id-registry" -p "127.0.0.1:$port:5000" registry:3 > /dev/null
for _ in $(seq 30); do curl -fs "http://127.0.0.1:$port/v2/" > /dev/null && break; sleep 1; done

build 0 "$good"
docker pull -q "$repo:main" > /dev/null
docker tag "$repo:main" "$id-web:latest"
docker tag "$repo:main" "$id-foreign:keep"
docker rmi "$repo:main" > /dev/null
docker compose -f "$work/project/docker-compose.yml" up -d --quiet-pull 2> /dev/null
docker exec "$id-web" sh -c 'echo precious > /data/text'
neighbour=$(docker inspect -f '{{.Id}} {{.State.StartedAt}}' "$id-neighbour")
shows v0

build 1 "$good"; "$site" update probe; shows v1; ok "a new build goes live"
started=$(docker inspect -f '{{.State.StartedAt}}' "$id-web")
"$site" update probe
[ "$started" = "$(docker inspect -f '{{.State.StartedAt}}' "$id-web")" ] || fail "restarted without a new build"
ok "nothing new, nothing restarted"

printf 'FROM busybox:1.37\nRUN false\n' | docker build -q -t "$repo:main" - > /dev/null 2>&1 && fail "the broken build passed"
"$site" update probe; shows v1; ok "broken build: v1 keeps running"

build 2 '["sh","-c","echo cannot start; exit 1"]'
"$site" update probe && fail "the crashing build passed"
shows v1; grep -q 'cannot start' "$SITE_STATE/probe/failed.log"; ok "crash at the start: v1 is live again"
"$site" update probe; shows v1; ok "the failed build is not tried again"

build 3 '["sleep","3600"]'
"$site" update probe && fail "the silent build passed"
shows v1; ok "no answer: v1 is live again"

touch "$work/block"; build 4 "$good"
(  "$site" update probe ) && fail "updated without a backup"
shows v1; rm "$work/block"; ok "backup fails: nothing changed"
"$site" update probe; shows v4
for n in 5 6 7; do build "$n" "$good"; "$site" update probe; done
shows v7

SECONDS=0; "$site" back probe; shows v6; ok "back one version in $SECONDS s"
"$site" update probe; shows v6; ok "the timer leaves the older version alone"
"$site" back probe "$(sha 4 | cut -c1-12)"; shows v4; ok "back to the third version before the newest"
"$site" back probe "$(sha 1 | cut -c1-12)" && fail "v1 should be gone"
build 8 "$good"; "$site" update probe; shows v8; ok "the next build goes live again"
"$site" list probe

versions=$(docker images --format '{{.Repository}}:{{.Tag}}' | grep -c "^$repo:0")
[ "$versions" = 4 ] || fail "$versions versions kept instead of 4"
ok "the live version and the 3 before it are kept, older ones removed"
docker image inspect "$id-foreign:keep" > /dev/null || fail "a foreign image is gone"
[ "$(docker exec "$id-web" cat /data/text)" = precious ] || fail "the volume changed"
[ "$neighbour" = "$(docker inspect -f '{{.Id}} {{.State.StartedAt}}' "$id-neighbour")" ] || fail "the neighbour was restarted"
ok "foreign image, volume and neighbour untouched"
echo "All good."
