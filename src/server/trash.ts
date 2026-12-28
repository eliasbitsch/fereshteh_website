import { mkdirSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { list, publicDir } from "./paths";

const TRASH = ".trash";
const KEEP_DAYS = 30;

/** Same folder, so the move also works across the Docker volumes. */
export function moveToTrash(path: string): void {
  const trash = join(dirname(path), TRASH);
  mkdirSync(trash, { recursive: true });
  renameSync(path, join(trash, `${Date.now()}~${basename(path)}`));
}

interface TrashEntry {
  from: string;
  name: string;
  deletedAt: number;
}

export function listTrash(folder: string): TrashEntry[] {
  const trash = publicDir(folder, TRASH);
  return list(trash)
    .map((entry) => ({
      from: join(trash, entry),
      name: entry.slice(entry.indexOf("~") + 1),
      deletedAt: Number.parseInt(entry, 10),
    }))
    .sort((a, b) => b.deletedAt - a.deletedAt);
}

export function emptyOldTrash(now = Date.now()): void {
  for (const folder of ["projects", "projects-thumbnails"]) {
    for (const entry of listTrash(folder)) {
      if (now - entry.deletedAt > KEEP_DAYS * 86_400_000) {
        rmSync(entry.from, { force: true });
      }
    }
  }
}
