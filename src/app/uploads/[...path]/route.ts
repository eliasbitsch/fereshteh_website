import { open, stat } from "node:fs/promises";
import { extname, join, sep } from "node:path";
import { Readable } from "node:stream";
import { publicDir } from "~/server/paths";

/**
 * Serves files from the mounted folders. Next.js only knows files in public/
 * that existed at build time; uploads come later.
 */
const FOLDERS = new Set([
  "projects",
  "projects-jpg",
  "projects-thumbnails",
  "thumbnails",
  "profile-picture",
  "documents",
]);

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

const YEAR = "public, max-age=31536000, immutable";
/** Same address, possibly new content: ask every time, answer is usually 304. */
const REVALIDATE = "public, no-cache";

const notFound = () => new Response("Not Found", { status: 404 });

function resolvePath(parts: string[]): string | null {
  const [folder, ...rest] = parts;
  const type = TYPES[extname(rest.at(-1) ?? "").toLowerCase()];
  // Hidden names are temporary uploads and the trash.
  const isSafe = rest.every(
    (p) => p && !p.startsWith(".") && !/[\\/\0]/u.test(p)
  );
  if (!(folder && FOLDERS.has(folder) && type && isSafe)) {
    return null;
  }
  const root = publicDir(folder);
  const path = join(root, ...rest);
  return path.startsWith(root + sep) ? path : null;
}

/** Tiles live in a folder named after their content; covers carry a version. */
const isVersioned = (request: Request, parts: string[]) =>
  (parts[0] === "projects-jpg" && parts.length > 2) ||
  /[?&]v=/u.test(request.url);

function parseRange(header: string | null, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/u.exec(header ?? "");
  if (!(match && (match[1] || match[2]))) {
    return null;
  }
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Number(match[2]) : size - 1;
  return { start, end: Math.min(end, size - 1) };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: parts } = await params;
  const path = resolvePath(parts);
  const info = path
    ? await stat(/*turbopackIgnore: true*/ path).catch(() => null)
    : null;
  if (!(path && info?.isFile())) {
    return notFound();
  }

  const etag = `"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"`;
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": isVersioned(request, parts) ? YEAR : REVALIDATE,
    "Content-Type": TYPES[extname(path).toLowerCase()],
    ETag: etag,
  });
  if (path.toLowerCase().endsWith(".svg")) {
    headers.set(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'unsafe-inline'; sandbox"
    );
  }
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }

  const range = parseRange(request.headers.get("range"), info.size);
  if (range && (range.start >= info.size || range.start > range.end)) {
    headers.set("Content-Range", `bytes */${info.size}`);
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = range ?? { start: 0, end: info.size - 1 };
  headers.set("Content-Length", String(end - start + 1));
  if (range) {
    headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`);
  }
  if (info.size === 0) {
    return new Response(null, { headers });
  }
  const file = await open(/*turbopackIgnore: true*/ path);
  const stream = file.createReadStream({ start, end });
  return new Response(Readable.toWeb(stream) as unknown as ReadableStream, {
    status: range ? 206 : 200,
    headers,
  });
}
