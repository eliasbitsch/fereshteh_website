# fereshteh_website

Portfolio of a UI/UX designer: small details matter. Read `README.md` for the
structure, commands and the conversion of PDFs.

- The content folders on the server are Fereshteh's work. Back them up before a
  deployment and never overwrite them with the copies in this repository.
- `src/content/data/admins.json` and `sessions.json` never go into git.
- Every file in the content folders is written through `src/server/json-store.ts`
  or by renaming a finished temporary file, never in place.
- Admin area: lists, switches and uploads are live at once; texts are drafts
  until "Save changes". New fields follow the same rule.
- Raise `FORMAT_VERSION` in `scripts/convert-pdf.py` when the tiles change; all
  PDFs are then converted again at the next start.
- The end-to-end tests change content: only against `tests/e2e/serve.sh`.
