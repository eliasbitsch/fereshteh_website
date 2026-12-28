#!/usr/bin/env bash
# Installs a new version. Runs on the server, inside the project folder:
#
#   bash update.sh <image.tar.gz> <docker-compose.yml>
#
# Order: back up everything that people changed, check the backup, install,
# check the website, compare the content. The old image and compose file stay,
# see rollback.sh.
#
# The content lives outside the project folder, so nothing that happens to the
# git folder can touch it. The first run moves it there.
set -euo pipefail
image=$(realpath "$1")
compose=$(realpath "$2")
stamp=$(date +%Y-%m-%d_%H%M%S)
save=$HOME/backups/fereshteh-website/$stamp
data=${CONTENT_DIR:-$HOME/data/fereshteh-website}
content="public/projects public/projects-jpg public/projects-thumbnails public/portfolio-images public/profile-picture public/documents src/content/data"

[ -f docker-compose.yml ] || { echo "Not the project folder: $PWD"; exit 1; }
# Accounts are readable for the website's own user only, so this runs as root in
# the image that is already there.
as_root() { docker run --rm -i --user 0 --network none --entrypoint sh -v "$HOME:$HOME" -w "$from" fereshteh-website:latest -ec "$1"; }
list="find $content -type f ! -name sessions.json ! -path '*/.trash/*' -print0 | sort -z | xargs -0 sha256sum"

from=$data
[ -d "$data/src/content/data" ] || from=$PWD

echo "1/5 Backup to $save"
mkdir -p "$save"
chmod 700 "$save"
as_root "$list" > "$save/sha256.txt"
as_root "tar -czf - $content" > "$save/content.tgz"
cp docker-compose.yml "$save/"
docker exec umami-db pg_dump -U umami -Fc umami > "$save/umami.dump"
docker tag "$(docker inspect -f '{{.Image}}' fereshteh-website)" "fereshteh-website:before-$stamp"

echo "2/5 Checking the backup"
check=$(mktemp -d "$save/check.XXXX")
tar -xzf "$save/content.tgz" -C "$check"
(cd "$check" && sha256sum --quiet -c "$save/sha256.txt")
[ -s "$save/sha256.txt" ]
docker exec -i umami-db pg_restore -l < "$save/umami.dump" > /dev/null
find "$check" -mindepth 1 -delete
rmdir "$check"
echo "    $(wc -l < "$save/sha256.txt") files, all identical"

echo "3/5 Installing"
docker load -q -i "$image"
cp "$compose" docker-compose.yml
docker compose config -q
if [ "$from" != "$data" ]; then
  # Same disk, so this only renames. The running container keeps its folders.
  mkdir -p "$data/public" "$data/src/content"
  as_root "for folder in $content; do mv -T \$folder $data/\$folder; done"
  from=$data
  echo "    Content moved to $data"
fi
docker compose up -d

echo "4/5 Waiting for the website"
probe='const r = await fetch("http://localhost:3000/"); process.exit(r.ok ? 0 : 1)'
for try in $(seq 30); do
  if docker exec fereshteh-website bun -e "$probe" 2>/dev/null; then break; fi
  if [ "$try" = 30 ]; then
    echo "The website does not answer. Go back with: bash rollback.sh $stamp"
    exit 1
  fi
  sleep 2
done

echo "5/5 Comparing the content"
as_root "sha256sum -c $save/sha256.txt" > /dev/null
echo "Done. To go back: bash rollback.sh $stamp"
