import { existsSync, renameSync, statSync } from "node:fs";
import type { Region } from "sharp";
import sharp from "sharp";
import { writeFileAtomic } from "./json-store";
import { list, publicDir } from "./paths";
import {
  fileNames,
  imageFolder,
  projectKeys,
  readTitle,
} from "./project-files";
import { listTrash, moveToTrash } from "./trash";

const FOLDER = "projects-thumbnails";
/** Ready-made card image; the originals can be 16 MB. */
const CARD = ".card.webp";
const CARD_SIZE = { width: 1600, height: 900, fit: "cover" } as const;
const ORIGINALS = [".png", ".jpg", ".jpeg", ".webp", ".avif"];

function findFile(names: string[], extensions: string[]) {
  for (const folder of [FOLDER, "thumbnails"]) {
    const files = new Set(list(publicDir(folder)));
    for (const name of names) {
      for (const extension of extensions) {
        if (files.has(name + extension)) {
          return { folder, file: name + extension };
        }
      }
    }
  }
  return null;
}

/** Address of the card image. The version makes a new cover visible at once. */
export function findCover(names: string[]): string | null {
  const found = findFile(names, [CARD, ...ORIGINALS]);
  if (!found) {
    return null;
  }
  const { mtimeMs } = statSync(publicDir(found.folder, found.file));
  return `/${found.folder}/${encodeURIComponent(found.file)}?v=${Math.round(mtimeMs)}`;
}

const cardPath = (key: string) =>
  publicDir(FOLDER, `${imageFolder(key)}${CARD}`);

/** Creates missing card images from the originals that are shown today. */
export async function prepareCards(): Promise<void> {
  for (const key of projectKeys()) {
    const names = fileNames(key, readTitle(key));
    if (findFile(names, [CARD])) {
      continue;
    }
    const original = findFile(names, ORIGINALS);
    if (original) {
      try {
        const source = publicDir(original.folder, original.file);
        const card = await sharp(source)
          .rotate()
          .resize({ ...CARD_SIZE, withoutEnlargement: false })
          .webp({ quality: 86 })
          .toBuffer();
        writeFileAtomic(cardPath(key), card);
      } catch (error) {
        console.error(`Cover of "${key}" could not be prepared:`, error);
      }
    }
  }
}

/** Visible part of the picture, as fractions of its width and height. */
export interface Crop {
  height: number;
  width: number;
  x: number;
  y: number;
}

function toRegion(crop: Crop, width: number, height: number): Region {
  const left = Math.min(width - 1, Math.max(0, Math.round(crop.x * width)));
  const top = Math.min(height - 1, Math.max(0, Math.round(crop.y * height)));
  return {
    left,
    top,
    width: Math.max(1, Math.min(width - left, Math.round(crop.width * width))),
    height: Math.max(
      1,
      Math.min(height - top, Math.round(crop.height * height))
    ),
  };
}

export async function saveCover(
  key: string,
  file: string,
  crop: Crop | null
): Promise<void> {
  // Turn the picture upright first, the crop refers to what was on screen.
  const upright = await sharp(file)
    .rotate()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = upright.info;
  let image = sharp(upright.data);
  if (crop) {
    image = image.extract(toRegion(crop, width, height));
  }
  const [card, small] = await Promise.all([
    image.clone().resize(CARD_SIZE).webp({ quality: 86 }).toBuffer(),
    image
      .clone()
      .resize({ ...CARD_SIZE, width: 800, height: 450 })
      .avif({ quality: 85 })
      .toBuffer(),
  ]);
  removeCovers(key);
  writeFileAtomic(cardPath(key), card);
  // Same name and format as before: an older version of the site finds it too.
  writeFileAtomic(publicDir(FOLDER, `${imageFolder(key)}.avif`), small);
}

export function removeCovers(key: string): void {
  for (const name of fileNames(key, readTitle(key))) {
    for (const extension of [CARD, ...ORIGINALS]) {
      const path = publicDir(FOLDER, name + extension);
      if (existsSync(path)) {
        moveToTrash(path);
      }
    }
  }
}

/** Only covers deleted together with the PDF, not ones replaced long before. */
export function restoreCovers(key: string, deletedAt: number): void {
  const names = new Set(
    fileNames(key, readTitle(key)).flatMap((name) =>
      [CARD, ...ORIGINALS].map((extension) => name + extension)
    )
  );
  for (const cover of listTrash(FOLDER)) {
    const target = publicDir(FOLDER, cover.name);
    const together = Math.abs(cover.deletedAt - deletedAt) < 10_000;
    if (together && names.has(cover.name) && !existsSync(target)) {
      renameSync(cover.from, target);
    }
  }
}
