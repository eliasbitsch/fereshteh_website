import type { ProjectImages } from "./projects";

/**
 * Geometry of the project viewer. A project is one tall sheet; every picture
 * resolution ("level") covers it with tiles. All positions are fractions of the
 * sheet, so they stay valid at every zoom.
 */
export interface Tile {
  height: number;
  left: number;
  src: string;
  top: number;
  width: number;
}

export interface Level {
  /** Same id, same pictures. */
  id: string;
  /** Tiles touching the given range (fractions of the sheet height). */
  tiles: (from: number, to: number) => Tile[];
  /** Width of the whole sheet in picture pixels. */
  width: number;
}

export interface Sheet {
  levels: Level[];
  micro: string | null;
  preview: string | null;
  /** height / width */
  ratio: number;
}

type Shown = Exclude<ProjectImages, { kind: "none" }>;

export function createSheet(images: Shown): Sheet {
  return images.kind === "pyramid" ? fromPyramid(images) : fromLegacy(images);
}

function fromPyramid({
  base,
  manifest: m,
}: Extract<Shown, { kind: "pyramid" }>): Sheet {
  const levels = m.levels.map((levelWidth): Level => {
    const height = (m.height * levelWidth) / m.width;
    const columns = Math.ceil(levelWidth / m.tileWidth);
    const rows = Math.ceil(height / m.tileHeight);
    return {
      id: `${base}/${levelWidth}`,
      width: levelWidth,
      tiles: (from, to) => {
        const first = clamp(
          Math.floor((from * height) / m.tileHeight),
          0,
          rows
        );
        const last = clamp(Math.ceil((to * height) / m.tileHeight), 0, rows);
        const tiles: Tile[] = [];
        for (let row = first; row < last; row++) {
          for (let column = 0; column < columns; column++) {
            const x = column * m.tileWidth;
            const y = row * m.tileHeight;
            const right = Math.min(levelWidth, x + m.tileWidth + m.overlap);
            const bottom = Math.min(height, y + m.tileHeight + m.overlap);
            tiles.push({
              src: `${base}/${levelWidth}-${column}-${row}.webp`,
              left: x / levelWidth,
              top: y / height,
              width: (right - x) / levelWidth,
              height: (bottom - y) / height,
            });
          }
        }
        return tiles;
      },
    };
  });
  return {
    ratio: m.height / m.width,
    micro: m.micro,
    preview: `${base}/preview.webp`,
    levels,
  };
}

/** Images of the previous version: strips of equal width below each other. */
function fromLegacy({ tiles }: Extract<Shown, { kind: "legacy" }>): Sheet {
  const heights = tiles.map((t) => t.height / t.width);
  const ratio = heights.reduce((sum, h) => sum + h, 0);
  let top = 0;
  const placed = tiles.map(({ src }, index): Tile => {
    const height = heights[index] / ratio;
    const tile = { src, left: 0, top, width: 1, height };
    top += height;
    return tile;
  });
  return {
    ratio,
    micro: null,
    preview: null,
    levels: [
      {
        id: tiles[0].src,
        width: tiles[0].width,
        tiles: (from, to) =>
          placed.filter((t) => t.top < to && t.top + t.height > from),
      },
    ],
  };
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Smallest level that is sharp enough for the shown width in device pixels. */
export function pickLevel(sheet: Sheet, devicePixels: number): number {
  const index = sheet.levels.findIndex((l) => l.width >= devicePixels * 0.95);
  return index === -1 ? sheet.levels.length - 1 : index;
}

// -- Placement ----------------------------------------------------------------

export interface Viewport {
  height: number;
  width: number;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
}

export const MIN_ZOOM = 0.5;

/** Width at 100 %. The same rule is in globals.css (.sheet). */
export const fitWidth = (viewport: Viewport) =>
  Math.min(
    viewport.width - 2 * gutter(viewport),
    Math.max(1000, viewport.width / 2)
  );

export const gutter = (viewport: Viewport) => (viewport.width < 640 ? 0 : 24);

/** Small screens need more zoom to read a sheet designed for a desktop. */
export const maxZoom = (viewport: Viewport) =>
  clamp(3000 / fitWidth(viewport), 3, 8);

/**
 * Where the sheet ends up when `point` (fraction of the sheet) is wanted at
 * `anchor` (position in the window), respecting centring and scroll limits.
 */
export function place(
  viewport: Viewport,
  ratio: number,
  zoom: number,
  point: { x: number; y: number },
  anchor: { x: number; y: number }
): Rect & { scrollLeft: number; scrollTop: number } {
  const margin = gutter(viewport);
  const width = fitWidth(viewport) * zoom;
  const height = width * ratio;
  const left = Math.max(margin, (viewport.width - width) / 2);
  const scrollLeft = clamp(
    left + point.x * width - anchor.x,
    0,
    Math.max(0, width + 2 * margin - viewport.width)
  );
  const scrollTop = clamp(
    margin + point.y * height - anchor.y,
    0,
    Math.max(0, height + 2 * margin - viewport.height)
  );
  return {
    left: left - scrollLeft,
    top: margin - scrollTop,
    width,
    scrollLeft,
    scrollTop,
  };
}
