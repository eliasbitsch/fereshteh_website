# Build on GitHub, run on the server

A push to `main` is tested, built and started once on GitHub
(`.github/workflows/ci.yml`, `image.yml`). Only an image that answers is
published to `ghcr.io/<owner>/<repository>`. The server looks for a new `:live`
image every two minutes, starts it and checks the page. If it does not answer, the
version before runs again. A failed build never reaches the server.

The server fetches; GitHub has no key to the server. Pull requests are only
tested: read-only token, no secrets, no image. Never use `pull_request_target`.

## Daily use (on the server)

```bash
~/deploy/site list fereshteh             # versions, * is live
~/deploy/site back fereshteh             # one version back
~/deploy/site back fereshteh 1a2b3c4d    # back to a listed version
~/deploy/site update fereshteh           # do not wait for the timer
journalctl -u site-update -n 50          # what happened
```

The live version and the three before it stay on the server, older ones are
removed. After `back` the site stays there until the next build of `main`.
Content folders, databases and other containers are never touched. The compose
file is not updated either: change it by hand on the server.

## Set up the server once

```bash
mkdir -p ~/deploy && cp -r deploy/site deploy/sites ~/deploy/
sudo cp deploy/site-update.* /etc/systemd/system/
~/deploy/site update fereshteh           # first run by hand, watch it
sudo systemctl enable --now site-update.timer
```

A private package also needs `docker login ghcr.io` with a classic token that
has only `read:packages`. A public package needs no login.

## Add another website

1. Repository: copy `ci.yml`, replace the `test` steps, drop `deploy-script` and
   call the shared workflow with the port and a page that must answer:

   ```yaml
   uses: eliasbitsch/fereshteh_website/.github/workflows/image.yml@<commit>
   with: { port: 3000, path: / }
   ```

2. Server: add `~/deploy/sites/<name>.conf`

   ```bash
   IMAGE=ghcr.io/eliasbitsch/<repository>   # lower case
   RUN_AS=<name>:latest                     # `image:` in the compose file
   PROJECT_DIR=$HOME/git/<repository>
   SERVICE=<service in the compose file>
   CONTAINER=<container name>
   # Optional: PORT=3000 HEALTH_PATH=/ HEALTH_SECONDS=60
   # Optional: before_update() { ...; }     # for example a backup
   ```

`deploy/test.sh` plays all of this through with a throwaway website.
