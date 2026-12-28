# fereshteh_website — Claude Code Notes

Portfolio site (Next.js + Bun) that serves long single-page PDFs as pre-rendered WebP tile images.

## PDF portfolio conversion

The site uses **rasterized WebP tiles** instead of pdf.js because the portfolio PDFs are extremely tall (up to 92 ft / 80000+ pt). pdf.js stutters on them, server-side conversion OOMs the 2GB container.

**Two conversion paths:**

- **Small/normal PDFs** (A4, multi-page, <10MB): Server converts automatically via `scripts/convert-pdf.py` (pdftoppm + Pillow).
- **Giant single-page portfolio PDFs** (HAPTO, ECOFIT, Aura): Run `scripts/convert-local.py` on a beefier host (uses all CPU cores in parallel), then SCP the tiles into `public/projects-jpg/` and update the matching `.status.json` to `{"status": "done", ...}`. The VPS container would OOM-kill on these.

**Config invariants:**

- WebP quality `80`, `MAX_WIDTH 3000`, `STRIP_HEIGHT 2000`.
- Status files at `public/projects-jpg/<name>.status.json` track conversion state; admin panel polls `/api/content/projects/conversion-status` and renders progress bars.
- Container memory limit: 2GB. VPS host has 7.7GB RAM + 4GB swap, but other services compete.

@/home/elias/vault/memory/claudeos-vps/fereshteh_website/MEMORY.md
