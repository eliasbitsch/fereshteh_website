#!/usr/bin/env bash
# Goes back to the version before an update. Runs on the server, inside the
# project folder:
#
#   bash rollback.sh <stamp> [--umami]
#
# The content stays as it is now, so nothing written since the update is lost;
# the previous version can read it. Umami changes its database during the
# update: with --umami the saved database comes back too, and the visits counted
# since then are gone.
set -euo pipefail
stamp=$1
save=$HOME/backups/fereshteh-website/$stamp
[ -f docker-compose.yml ] && [ -f "$save/docker-compose.yml" ]

docker tag "fereshteh-website:before-$stamp" fereshteh-website:latest
cp docker-compose.yml "$save/docker-compose.new.yml"
# Older versions expect the content in the project folder; it stays where it is.
data=${CONTENT_DIR:-$HOME/data/fereshteh-website}
sed -E "s#- \./(public|src)/#- $data/\1/#" "$save/docker-compose.yml" > docker-compose.yml

if [ "${2:-}" = "--umami" ]; then
  docker stop umami > /dev/null
  docker exec umami-db dropdb -U umami --force umami
  docker exec umami-db createdb -U umami umami
  docker exec -i umami-db pg_restore -U umami -d umami --no-owner < "$save/umami.dump"
  docker compose up -d
else
  docker compose up -d --no-deps fereshteh-website
  echo "Umami keeps running in the new version. Do not start it from the old"
  echo "compose file without --umami."
fi
echo "Back on the version before $stamp."
