import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import type {
  LegacyTile,
  Manifest,
  Project,
  ProjectImages,
} from "~/lib/projects";
import { manifestSchema, normalizeProjectFilename } from "~/lib/projects";
import { findCover, removeCovers, restoreCovers } from "./covers";
import { imageSize } from "./image-size";
import { readJson } from "./json-store";
import { list, publicDir } from "./paths";
import {
  fileNames,
  imageFolder,
  pdfFile,
  projectKeys,
  readMetadata,
  readOrder,
  readTitle,
  saveOrder,
  writeMetadata,
} from "./project-files";
import { emptyOldTrash, listTrash, moveToTrash } from "./trash";

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

// -- Page images --------------------------------------------------------------

export const readManifest = (key: string) => readManifestIn(imageFolder(key));

function readManifestIn(folder: string): Manifest | null {
  try {
    const path = publicDir("projects-jpg", folder, "manifest.json");
    return manifestSchema.nullable().parse(readJson(path, null));
  } catch {
    return null; // damaged: treated like a missing one, gets converted again
  }
}

function legacyTiles(names: string[]): string[] {
  const files = list(publicDir("projects-jpg"));
  for (const name of names) {
    const pattern = new RegExp(
      `^${escapeRegExp(name)}-page-\\d{3}\\.(webp|avif|jpg|png)$`
    );
    const found = files.filter((f) => pattern.test(f)).sort();
    if (found.length > 0) {
      return found;
    }
  }
  return [];
}

export async function getProjectImages(key: string): Promise<ProjectImages> {
  const manifest = readManifest(key);
  if (manifest) {
    const base = `/projects-jpg/${imageFolder(key)}/${manifest.revision}`;
    return { kind: "pyramid", base, manifest };
  }
  const files = legacyTiles(fileNames(key, readTitle(key)));
  const tiles = await Promise.all(
    files.map(async (file): Promise<LegacyTile> => {
      const size = await imageSize(publicDir("projects-jpg", file));
      return { src: `/projects-jpg/${file}`, ...size };
    })
  );
  return tiles.length > 0 ? { kind: "legacy", tiles } : { kind: "none" };
}

// -- List ---------------------------------------------------------------------

export function getProjects(): Project[] {
  const metadata = readMetadata();
  const projects = projectKeys().map((key): Project => {
    const meta = metadata[key] ?? metadata[normalizeProjectFilename(key)] ?? {};
    return {
      key,
      title: meta.title || key,
      subtitle: meta.subtitle || null,
      pdfPath: `/projects/${encodeURIComponent(basename(pdfFile(key)))}`,
      coverPath: findCover(fileNames(key, meta.title)),
    };
  });
  const position = new Map(readOrder().map((title, index) => [title, index]));
  const rank = (p: Project) => position.get(p.title) ?? Number.MAX_SAFE_INTEGER;
  return projects.sort((a, b) => rank(a) - rank(b));
}

export const findProject = (key: string) =>
  getProjects().find((p) => p.key === key);

// -- Changes ------------------------------------------------------------------

export class ProjectError extends Error {}

export function updateProject(
  key: string,
  change: { title: string; subtitle: string }
): void {
  const projects = getProjects();
  const project = projects.find((p) => p.key === key);
  if (!project) {
    throw new ProjectError("This project no longer exists");
  }
  const title = change.title.trim();
  if (projects.some((p) => p.key !== key && p.title === title)) {
    throw new ProjectError("Another project already has this title");
  }
  const metadata = readMetadata();
  const metaKey = metadata[key] ? key : normalizeProjectFilename(key);
  const target = metadata[metaKey] ? metaKey : key;
  metadata[target] = {
    ...metadata[target],
    title,
    subtitle: change.subtitle.trim() || undefined,
  };
  writeMetadata(metadata);
  // The order file lists titles, so a renamed project has to keep its place.
  if (title !== project.title) {
    saveOrder(projects.map((p) => (p.key === key ? title : p.title)));
  }
}

/** Order by key; projects missing in the list keep their place at the end. */
export function reorderProjects(keys: string[]): void {
  const position = new Map(keys.map((key, index) => [key, index]));
  const rank = (p: Project) => position.get(p.key) ?? Number.MAX_SAFE_INTEGER;
  saveOrder(
    getProjects()
      .sort((a, b) => rank(a) - rank(b))
      .map((p) => p.title)
  );
}

// -- Delete and restore -------------------------------------------------------

/** Takes the project off the site; it can be restored for 30 days. */
export function deleteProject(key: string): void {
  if (!findProject(key)) {
    throw new ProjectError("This project no longer exists");
  }
  removeCovers(key);
  moveToTrash(pdfFile(key));
}

export function restoreProject(key: string): void {
  if (projectKeys().includes(key)) {
    return;
  }
  const wanted = `${key}.pdf`.toLowerCase();
  const pdf = listTrash("projects").find(
    (f) => f.name.toLowerCase() === wanted
  );
  if (!pdf) {
    throw new ProjectError("The project is no longer in the trash");
  }
  renameSync(pdf.from, publicDir("projects", pdf.name));
  restoreCovers(key, pdf.deletedAt);
}

export interface DeletedProject {
  deletedAt: number;
  key: string;
  title: string;
}

export function listDeleted(): DeletedProject[] {
  const seen = new Set(projectKeys());
  const deleted: DeletedProject[] = [];
  for (const { name, deletedAt } of listTrash("projects")) {
    const key = name.replace(/\.pdf$/iu, "");
    // The trash also holds replaced PDFs; only the newest one counts.
    if (!seen.has(key)) {
      seen.add(key);
      deleted.push({ key, title: readTitle(key) || key, deletedAt });
    }
  }
  return deleted;
}

/**
 * Runs when the server starts: removes deleted projects for good once they left
 * the trash, and tiles that only stayed for visitors who had them open.
 */
export function cleanUp(): void {
  emptyOldTrash();
  const kept = new Set([
    ...projectKeys().map(imageFolder),
    ...listTrash("projects").map((f) => imageFolder(f.name.slice(0, -4))),
  ]);
  const root = publicDir("projects-jpg");
  if (!existsSync(root)) {
    return;
  }
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const folder = join(root, entry.name);
    if (!kept.has(entry.name)) {
      rmSync(folder, { recursive: true, force: true });
      continue;
    }
    const manifest = readManifestIn(entry.name);
    const used = ["manifest.json", manifest?.revision];
    for (const name of manifest ? readdirSync(folder) : []) {
      if (!used.includes(name)) {
        rmSync(join(folder, name), { recursive: true, force: true });
      }
    }
  }
}
