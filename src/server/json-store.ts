import { randomBytes } from "node:crypto";
import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeSync,
} from "node:fs";
import { dirname } from "node:path";

const isMissing = (error: unknown) =>
  (error as NodeJS.ErrnoException)?.code === "ENOENT";

/**
 * Reads a JSON file. A missing file gives the fallback; a damaged file throws,
 * so nobody overwrites real content with defaults by accident.
 */
export function readJson<T>(path: string, fallback: T): T {
  let text: string;
  try {
    text = readFileSync(path, "utf-8");
  } catch (error) {
    if (isMissing(error)) {
      return fallback;
    }
    throw error;
  }
  return text.trim() ? (JSON.parse(text) as T) : fallback;
}

/** Writes to a temporary file and renames it: readers see old or new, never half. */
export function writeFileAtomic(
  path: string,
  data: string | Uint8Array,
  mode = 0o644
): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    const handle = openSync(temporary, "w", mode);
    try {
      const bytes = typeof data === "string" ? Buffer.from(data) : data;
      let offset = 0;
      while (offset < bytes.length) {
        offset += writeSync(handle, bytes, offset);
      }
      fsyncSync(handle);
    } finally {
      closeSync(handle);
    }
    renameSync(temporary, path);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

export function writeJson(path: string, value: unknown, mode?: number): void {
  writeFileAtomic(path, JSON.stringify(value, null, 2), mode);
}
