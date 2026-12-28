import { describe, expect, it } from "vitest";
import type { Manifest } from "~/lib/projects";
import { createSheet, fitWidth, pickLevel, place } from "~/lib/sheet";

const manifest: Manifest = {
  format: 1,
  source: "x",
  revision: "abc123",
  width: 1200,
  height: 10_000,
  tileWidth: 2400,
  tileHeight: 1600,
  overlap: 2,
  levels: [1200, 2400, 4800],
  pages: 1,
  micro: "",
};
const sheet = createSheet({ kind: "pyramid", base: "/b", manifest });

describe("tiles", () => {
  it("cover the whole sheet without a gap at every level", () => {
    for (const level of sheet.levels) {
      const tiles = level.tiles(0, 1);
      const tops = [...new Set(tiles.map((t) => t.top))];
      const lefts = [...new Set(tiles.map((t) => t.left))];
      expect(tiles).toHaveLength(tops.length * lefts.length);
      for (const [index, top] of tops.entries()) {
        const { height } = tiles.find((t) => t.top === top)!;
        expect(top + height).toBeGreaterThanOrEqual(tops[index + 1] ?? 1);
      }
      for (const [index, left] of lefts.entries()) {
        const { width } = tiles.find((t) => t.left === left)!;
        expect(left + width).toBeGreaterThanOrEqual(lefts[index + 1] ?? 1);
      }
    }
  });

  it("are only requested for the visible part", () => {
    expect(sheet.levels[0].tiles(0, 0.1).map((t) => t.src)).toEqual([
      "/b/1200-0-0.webp",
    ]);
    expect(sheet.levels[0].tiles(-0.5, -0.1)).toEqual([]);
  });

  it("use the smallest level that is sharp", () => {
    expect(pickLevel(sheet, 390)).toBe(0);
    expect(pickLevel(sheet, 1200)).toBe(0);
    expect(pickLevel(sheet, 2000)).toBe(1);
    expect(pickLevel(sheet, 9000)).toBe(2);
  });

  it("place images of the previous version below each other", () => {
    const legacy = createSheet({
      kind: "legacy",
      tiles: [
        { src: "a", width: 100, height: 300 },
        { src: "b", width: 100, height: 100 },
      ],
    });
    expect(legacy.ratio).toBe(4);
    expect(legacy.levels[0].tiles(0, 1)).toEqual([
      { src: "a", left: 0, top: 0, width: 1, height: 0.75 },
      { src: "b", left: 0, top: 0.75, width: 1, height: 0.25 },
    ]);
  });
});

describe("zoom", () => {
  const viewport = { width: 1440, height: 900 };

  it("keeps the point under the pointer", () => {
    const anchor = { x: 900, y: 500 };
    const point = { x: 0.6, y: 0.4 };
    const at = place(viewport, 8, 3, point, anchor);
    expect(at.left + point.x * at.width).toBeCloseTo(anchor.x);
    expect(at.top + point.y * at.width * 8).toBeCloseTo(anchor.y);
  });

  it("centres a sheet that is narrower than the window", () => {
    const at = place(viewport, 8, 1, { x: 0, y: 0 }, { x: 0, y: 0 });
    expect(at.left).toBe((1440 - fitWidth(viewport)) / 2);
    expect(at.scrollLeft).toBe(0);
  });
});
