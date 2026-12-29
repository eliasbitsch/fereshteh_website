# Fereshteh Hosseini, portfolio

Website with an admin area. Next.js, React, Tailwind and bun; no database, all
content lives in JSON files and folders that are mounted into the container.

## Development

```bash
bun install
bun run dev          # http://localhost:3000
bun run lint         # Biome
bun run type-check
bun run test         # unit tests
```

Converting PDFs needs Python with `pypdfium2` and `Pillow`. Without them the
website runs, only new PDFs stay unprepared.

End-to-end tests change content, so they run against a throw-away container
called `fereshteh-e2e`:

```bash
docker build -t fereshteh-website .
sh tests/e2e/serve.sh
bun run test:e2e
```

## Where things are

| Folder | Content |
| --- | --- |
| `src/app/(site)` | Home page, one file per section |
| `src/app/projects/[slug]` | Project viewer with zoom |
| `src/app/admin` | Admin area: views in `_components`, state in `_lib` |
| `src/app/api` | Routes, thin: they check the session and call `src/server` |
| `src/server` | Reading and writing content, accounts, uploads, conversion |
| `src/lib` | Types and helpers used by server and browser |
| `scripts/convert-pdf.py` | Turns a PDF into image tiles |
| `scripts/admin-link.ts` | One-time links to choose a password |

Content (mounted, never part of the image). On the server it is in
`~/data/fereshteh-website` (or `CONTENT_DIR`), outside the git folder, so a pull
or reset never touches it:

| Path | Content |
| --- | --- |
| `src/content/data` | Texts, project list, accounts, sessions |
| `public/projects` | Original PDFs, deleted ones in `.trash` for 30 days |
| `public/projects-jpg` | Converted tiles, can be created again at any time |
| `public/projects-thumbnails`, `public/portfolio-images` | Covers |
| `public/profile-picture`, `public/documents` | Portrait, resume |

## How a PDF becomes a project page

After an upload the server runs `convert-pdf.py` in the background. All pages
become one sheet, cut into WebP tiles at 1200, 2400 and 4800 pixels width, plus
a tiny preview that is part of the page. The viewer shows the preview first and
fades the sharp tiles in; it loads the level that matches zoom and screen.

A new version is only used once it is complete. PDFs without tiles are
converted when the container starts (`PDF_AUTOCONVERT=off` turns that off).

## Accounts

There is no sign-up and no reset e-mail. New passwords are chosen with a
one-time link that works for 48 hours:

```bash
docker exec fereshteh-website bun scripts/admin-link.ts                  # list
docker exec fereshteh-website bun scripts/admin-link.ts <e-mail>         # new link
docker exec fereshteh-website bun scripts/admin-link.ts <e-mail> --new   # add account
```

Passwords are stored as argon2id. Hashes in the old format are never accepted.

## Deployment

GitHub builds the image and the server fetches it, see [deploy](deploy/README.md).

The older scripts are only needed when the compose file or Umami changes. `docker
compose` needs `UMAMI_DB_PASSWORD` and `UMAMI_APP_SECRET` in the environment
file. They run on the server, inside the project folder:

```bash
bash update.sh <image.tar.gz> <docker-compose.yml>   # backs up, installs, compares
bash rollback.sh <stamp> [--umami]                   # back to the version before
```

Both scripts are in `scripts/deploy`. Build the image as
`fereshteh-website:latest` and copy it over with the compose file. The content
folders are the only copy of the content, so never update without the backup.
