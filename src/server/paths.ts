import { readdirSync } from "node:fs";
import { join } from "node:path";

/** Resolved on every call, so tests can point the app at a temporary folder. */
export const dataFile = (name: string) =>
  join(/*turbopackIgnore: true*/ process.cwd(), "src/content/data", name);

export const publicDir = (...parts: string[]) =>
  join(/*turbopackIgnore: true*/ process.cwd(), "public", ...parts);

/** File names in a folder; a missing folder counts as empty. */
export function list(dir: string): string[] {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}
