#!/bin/sh
# Starts a throw-away copy of the website for the end-to-end tests.
#
#   sh tests/e2e/serve.sh [image]     start on http://localhost:3105
#   docker rm -f fereshteh-e2e        stop
#
# The container has no volumes: nothing the tests do can reach real content.
set -e
cd "$(dirname "$0")/../.."
image=${1:-fereshteh-website}
name=fereshteh-e2e

docker rm -f $name >/dev/null 2>&1 || true
docker run -d --init --name $name -p 3105:3000 \
  -e INSECURE_COOKIES=1 -e SITE_URL=http://localhost:3105 "$image" >/dev/null
docker exec -u 0 $name sh -c 'mkdir -p src/content/data public/documents public/profile-picture'
docker cp -q src/content/data/content.json $name:/app/src/content/data/
docker cp -q public/profile-picture/. $name:/app/public/profile-picture/
docker cp -q public/documents/. $name:/app/public/documents/
docker exec -u 0 $name sh -c 'chown -R "$(stat -c %u:%g /app/server.js)" src public 2>/dev/null; chmod -R u+rwX,go+rwX src public'
mkdir -p .e2e
docker exec $name bun scripts/admin-link.ts admin@example.test --new > .e2e/link.txt
docker exec $name bun scripts/admin-link.ts second@example.test --new > .e2e/link-second.txt
echo "Test copy is running: http://localhost:3105"
