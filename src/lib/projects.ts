import { z } from "zod";

/** Written by scripts/convert-pdf.py next to the tiles. */
export const manifestSchema = z.object({
  format: z.number(),
  source: z.string(),
  revision: z.string().regex(/^[a-f0-9]+$/u),
  width: z.number().positive(),
  height: z.number().positive(),
  tileWidth: z.number().positive(),
  tileHeight: z.number().positive(),
  overlap: z.number().min(0),
  levels: z.array(z.number().positive()).min(1),
  pages: z.number(),
  micro: z.string(),
  /** Set while only the smallest level exists and the others are on their way. */
  draft: z.boolean().optional(),
});
export type Manifest = z.infer<typeof manifestSchema>;

export interface LegacyTile {
  height: number;
  src: string;
  width: number;
}

/** What the project viewer can show. */
export type ProjectImages =
  | { kind: "pyramid"; base: string; manifest: Manifest }
  | { kind: "legacy"; tiles: LegacyTile[] }
  | { kind: "none" };

export interface Project {
  coverPath: string | null;
  /** File name of the PDF without extension; never changes. */
  key: string;
  pdfPath: string;
  subtitle: string | null;
  title: string;
}

export type ConversionState =
  | { state: "ready" }
  | { state: "queued" }
  | {
      state: "converting";
      done: number;
      total: number;
      /** Visitors already see this PDF, sharper pictures are on their way. */
      isVisible: boolean;
    }
  | { state: "error"; message: string };

export interface AdminProject extends Project {
  conversion: ConversionState;
  pdfBytes: number;
}

export const projectHref = (title: string) =>
  `/projects/${encodeURIComponent(title)}`;

/** File name for tiles and covers: lower case, words joined by hyphens. */
export function normalizeProjectFilename(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w-]/g, "-")
    .replace(/-+/gu, "-")
    .replace(/^-|-$/gu, "");
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
