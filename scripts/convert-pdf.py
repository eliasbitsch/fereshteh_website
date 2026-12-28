#!/usr/bin/env python3
"""
Turns a project PDF into a small image pyramid for the project viewer.

    python3 convert-pdf.py <pdf> <output_dir> <base_name>

Result (published in one step, visitors never see a half finished set):

    <output_dir>/<base_name>/manifest.json
    <output_dir>/<base_name>/<revision>/preview.webp
    <output_dir>/<base_name>/<revision>/<level width>-<column>-<row>.webp

All pages are stacked into one sheet that is SHEET_WIDTH units wide. Every
level is a whole multiple of that width, so tile edges fall on whole pixels.
Tiles repeat OVERLAP pixels of their right and lower neighbour; the browser can
round positions as it likes without a gap showing between them.

Progress goes to stdout, one JSON object per line. Exit code 0 means published.
"""

import base64
import hashlib
import io
import json
import math
import multiprocessing
import os
import shutil
import sys
import threading
from concurrent.futures import ProcessPoolExecutor, as_completed

import pypdfium2 as pdfium
from PIL import Image

# Raise this when the output changes: existing PDFs are then converted again.
FORMAT_VERSION = 1

SHEET_WIDTH = 1200
LEVELS = (1200, 2400, 4800)
TILE_WIDTH = 2400
TILE_HEIGHT = 1600
OVERLAP = 2
QUALITY = {1200: 82, 2400: 80, 4800: 74}
WEBP_METHOD = 2  # 40 % faster than 4 at the same visible quality, files 7 % larger

PREVIEW_WIDTH = 240
PREVIEW_MAX_HEIGHT = 16000  # WebP allows 16383
MICRO_WIDTH = 24
MICRO_MAX_HEIGHT = 1200
MAX_WORKERS = 4
WORKER_MEMORY = 900 * 2**20

Image.MAX_IMAGE_PIXELS = None


def emit(**data):
    print(json.dumps(data), flush=True)


def available_cpus():
    """CPU limit of the container, not the core count of the host."""
    count = len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else os.cpu_count() or 1
    try:
        quota, period = open("/sys/fs/cgroup/cpu.max", encoding="ascii").read().split()
        if quota != "max":
            count = min(count, max(1, int(quota) // int(period)))
    except (OSError, ValueError):
        pass
    return count


def worker_count(bands):
    """As many as CPUs and memory allow; 1 GB stays free for the website."""
    count = min(MAX_WORKERS, available_cpus(), bands)
    try:
        limit = open("/sys/fs/cgroup/memory.max", encoding="ascii").read().strip()
        if limit != "max":
            count = min(count, (int(limit) - 2**30) // WORKER_MEMORY)
    except (OSError, ValueError):
        pass
    return max(1, count)


def file_hash(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while chunk := handle.read(1 << 20):
            digest.update(chunk)
    return digest.hexdigest()


# -- Layout -------------------------------------------------------------------


def stack_pages(document):
    """Places all pages below each other: [(top, height)] in sheet units."""
    pages, top = [], 0
    for index in range(len(document)):
        width, height = document.get_page_size(index)
        units = max(1, round(height * SHEET_WIDTH / width))
        pages.append((top, units))
        top += units
    return pages, top


# -- Workers ------------------------------------------------------------------

_pdf_path = None


def start_worker(pdf_path):
    global _pdf_path
    _pdf_path = pdf_path
    os.nice(10)  # the website comes first
    # An orphaned worker (parent killed) must not keep running.
    parent = os.getppid()

    def watch():
        event = threading.Event()
        while not event.wait(2):
            if os.getppid() != parent:
                os._exit(1)

    threading.Thread(target=watch, daemon=True).start()


def render_band(document, pages, y, height, level):
    """Renders the sheet region y..y+height (pixels at this level), full width."""
    factor = level // SHEET_WIDTH
    band = Image.new("RGB", (level, height), "white")
    for index, (top, units) in enumerate(pages):
        page_top, page_height = top * factor, units * factor
        start, end = max(y, page_top), min(y + height, page_top + page_height)
        if start >= end:
            continue
        page = document[index]
        width_pt, height_pt = page.get_size()
        scale = level / width_pt
        crop = (
            0,
            max(0.0, height_pt - (end - page_top) / scale),
            0,
            (start - page_top) / scale,
        )
        bitmap = page.render(scale=scale, crop=crop, fill_color=(255, 255, 255, 255), rev_byteorder=True)
        part = bitmap.to_pil().convert("RGB")
        if part.size != (level, end - start):
            part = fit(part, level, end - start)
        band.paste(part, (0, start - y))
        bitmap.close()
        page.close()
    return band


def fit(image, width, height):
    """Corrects the odd rounding pixel without resampling the whole band."""
    result = Image.new("RGB", (width, height), "white")
    if image.height < height:  # repeat the last line instead of a white hairline
        result.paste(image.crop((0, image.height - 1, image.width, image.height)).resize((width, height)), (0, 0))
    result.paste(image, (0, 0))
    return result


def convert_band(pages, sheet_height, band, out_dir, preview_width):
    """
    One band is a row of the smallest level, i.e. 4 rows of the largest one.
    Everything is rendered once at the largest level and reduced from there;
    that is faster than rendering each level and gives the cleanest text.
    """
    largest = LEVELS[-1]
    factor = largest // LEVELS[0]
    y = band * TILE_HEIGHT * factor
    full = sheet_height * factor
    # Overlap has to exist at every level, so read a little further down.
    # One call per band: every call decodes the artwork again (3-4 s for big PDFs).
    end = min(y + (TILE_HEIGHT + OVERLAP) * factor, full)
    # Opened per band: PDFium keeps every decoded picture until the file closes.
    document = pdfium.PdfDocument(_pdf_path)
    try:
        image = render_band(document, pages, y, end - y, largest)
    finally:
        document.close()

    count = 0
    for level in reversed(LEVELS):
        step = largest // level
        scaled = image if step == 1 else image.reduce(step)
        rows = factor // step
        for index in range(rows):
            top = index * TILE_HEIGHT
            if top >= scaled.height or y // step + top >= sheet_height * (level // SHEET_WIDTH):
                break
            part = scaled.crop((0, top, scaled.width, min(top + TILE_HEIGHT + OVERLAP, scaled.height)))
            count += save_row(part, level, y // step // TILE_HEIGHT + index, out_dir)

    # Slice of the whole-page preview, without the overlap rows.
    own = image.crop((0, 0, largest, min(TILE_HEIGHT * factor, full - y)))
    top_px = round(band * TILE_HEIGHT * preview_width / SHEET_WIDTH)
    bottom_px = round((y + own.height) / factor * preview_width / SHEET_WIDTH)
    small = own.resize((preview_width, max(1, bottom_px - top_px)), Image.BOX)
    return count, band, top_px, small.tobytes(), small.size


def save_row(image, level, row, out_dir):
    columns = math.ceil(level / TILE_WIDTH)
    for column in range(columns):
        left = column * TILE_WIDTH
        tile = image if columns == 1 else image.crop((left, 0, min(left + TILE_WIDTH + OVERLAP, level), image.height))
        tile.save(
            os.path.join(out_dir, f"{level}-{column}-{row}.webp"),
            format="WEBP",
            quality=QUALITY[level],
            method=WEBP_METHOD,
        )
    return columns


# -- Main ---------------------------------------------------------------------


def write_atomic(path, text):
    temporary = f"{path}.{os.getpid()}.tmp"
    with open(temporary, "w", encoding="utf-8") as handle:
        handle.write(text)
        handle.flush()
        os.fsync(handle.fileno())
    os.replace(temporary, path)


def to_webp(image, quality):
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=quality, method=6)
    return buffer.getvalue()


def convert(pdf_path, output_dir, base_name):
    source = file_hash(pdf_path)
    revision = hashlib.sha256(f"{FORMAT_VERSION}:{source}".encode()).hexdigest()[:12]
    project_dir = os.path.join(output_dir, base_name)
    work_dir = os.path.join(project_dir, f".work-{revision}")
    final_dir = os.path.join(project_dir, revision)
    shutil.rmtree(work_dir, ignore_errors=True)
    os.makedirs(work_dir)

    try:
        document = pdfium.PdfDocument(pdf_path)
        pages, sheet_height = stack_pages(document)
        document.close()
        if not pages:
            raise ValueError("The PDF has no pages")

        preview_width = min(PREVIEW_WIDTH, max(8, PREVIEW_MAX_HEIGHT * SHEET_WIDTH // sheet_height))
        preview = Image.new("RGB", (preview_width, max(1, round(sheet_height * preview_width / SHEET_WIDTH))), "white")
        bands = math.ceil(sheet_height / TILE_HEIGHT)
        emit(done=0, total=bands)

        with ProcessPoolExecutor(
            max_workers=worker_count(bands),
            mp_context=multiprocessing.get_context("fork" if hasattr(os, "fork") else None),
            initializer=start_worker,
            initargs=(pdf_path,),
        ) as pool:
            jobs = [
                pool.submit(convert_band, pages, sheet_height, band, work_dir, preview_width)
                for band in range(bands)
            ]
            for done, job in enumerate(as_completed(jobs), start=1):
                _, _, top, pixels, size = job.result()
                preview.paste(Image.frombytes("RGB", size, pixels), (0, top))
                emit(done=done, total=bands)

        with open(os.path.join(work_dir, "preview.webp"), "wb") as handle:
            handle.write(to_webp(preview, 45))
        micro_height = min(MICRO_MAX_HEIGHT, max(1, round(sheet_height * MICRO_WIDTH / SHEET_WIDTH)))
        micro = to_webp(preview.resize((MICRO_WIDTH, micro_height), Image.BOX), 30)

        shutil.rmtree(final_dir, ignore_errors=True)
        os.replace(work_dir, final_dir)
        write_atomic(
            os.path.join(project_dir, "manifest.json"),
            json.dumps(
                {
                    "format": FORMAT_VERSION,
                    "source": source,
                    "revision": revision,
                    "width": SHEET_WIDTH,
                    "height": sheet_height,
                    "tileWidth": TILE_WIDTH,
                    "tileHeight": TILE_HEIGHT,
                    "overlap": OVERLAP,
                    "levels": list(LEVELS),
                    "pages": len(pages),
                    "micro": "data:image/webp;base64," + base64.b64encode(micro).decode(),
                }
            ),
        )
        for entry in os.listdir(project_dir):
            if entry not in (revision, "manifest.json"):
                stale = os.path.join(project_dir, entry)
                shutil.rmtree(stale, ignore_errors=True) if os.path.isdir(stale) else os.remove(stale)
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    try:
        convert(*sys.argv[1:4])
    except Exception as error:  # reported to the admin page
        emit(error=str(error) or type(error).__name__)
        sys.exit(1)


if __name__ == "__main__":
    main()
