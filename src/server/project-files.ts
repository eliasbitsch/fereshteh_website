import { normalizeProjectFilename } from "~/lib/projects";
import { readJson, writeJson } from "./json-store";
import { dataFile, list, publicDir } from "./paths";

export interface ProjectMetadata {
  subtitle?: string;
  title?: string;
}

const metadataFile = () => dataFile("projects-metadata.json");
const orderFile = () => dataFile("projects-order.json");

export const readMetadata = () =>
  readJson<Record<string, ProjectMetadata>>(metadataFile(), {});

export const writeMetadata = (metadata: Record<string, ProjectMetadata>) =>
  writeJson(metadataFile(), metadata);

export function forgetMetadata(key: string): void {
  const { [key]: old, ...others } = readMetadata();
  if (old) {
    writeMetadata(others);
  }
}

export const readOrder = () =>
  readJson<{ order?: string[] }>(orderFile(), {}).order ?? [];

export const saveOrder = (order: string[]) => writeJson(orderFile(), { order });

/** PDF names without extension. "*.web.pdf" are leftovers of an old optimizer. */
export function projectKeys(): string[] {
  return list(publicDir("projects"))
    .filter((f) => /\.pdf$/iu.test(f) && !/\.web\.pdf$/iu.test(f))
    .filter((f) => !f.startsWith("."))
    .map((f) => f.replace(/\.pdf$/iu, ""));
}

export function pdfFile(key: string): string {
  const name = list(publicDir("projects")).find(
    (f) => f.toLowerCase() === `${key}.pdf`.toLowerCase()
  );
  return publicDir("projects", name ?? `${key}.pdf`);
}

/**
 * Names under which images of a project may be stored. Older uploads used the
 * title or the file name without its trailing number.
 */
export function fileNames(key: string, title?: string): string[] {
  const names = [key, normalizeProjectFilename(key)];
  names.push(normalizeProjectFilename(key).replace(/-\d+$/u, ""));
  if (title) {
    names.push(title, normalizeProjectFilename(title));
  }
  return [...new Set(names)].filter(Boolean);
}

export const readTitle = (key: string, metadata = readMetadata()) =>
  (metadata[key] ?? metadata[normalizeProjectFilename(key)])?.title;

/** One folder per PDF; the name must not depend on the editable title. */
export const imageFolder = (key: string) =>
  normalizeProjectFilename(key) || "project";
