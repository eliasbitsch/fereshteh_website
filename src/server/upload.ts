import { randomBytes } from "node:crypto";
import { mkdir, open, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { HttpError } from "./http";

const MB = 1024 * 1024;
export const MAX_PDF_BYTES = 200 * MB;
export const MAX_IMAGE_BYTES = 60 * MB;
export const MAX_ICON_BYTES = MB;

const tooLarge = (limit: number) =>
  new HttpError(413, `The file is larger than ${Math.round(limit / MB)} MB`);

/**
 * Streams the request body to a hidden file next to `target` and hands its path
 * to `use`. Nothing visible changes until `use` moves the finished file, so a
 * cancelled or broken upload leaves everything as it was.
 */
export async function receiveFile<T>(
  request: Request,
  { target, limit }: { target: string; limit: number },
  use: (path: string, head: Buffer) => Promise<T>
): Promise<T> {
  const announced = Number(request.headers.get("content-length") ?? 0);
  if (announced > limit) {
    throw tooLarge(limit);
  }
  if (!request.body) {
    throw new HttpError(400, "No file received");
  }
  await mkdir(dirname(target), { recursive: true });
  const part = join(
    dirname(target),
    `.upload-${randomBytes(8).toString("hex")}`
  );
  try {
    const { size, head } = await writeBody(request.body, part, limit);
    if (size === 0) {
      throw new HttpError(400, "The file is empty");
    }
    if (announced && size !== announced) {
      throw new HttpError(400, "The upload was interrupted");
    }
    return await use(part, head);
  } finally {
    await rm(part, { force: true });
  }
}

async function writeBody(
  body: ReadableStream<Uint8Array>,
  path: string,
  limit: number
) {
  const handle = await open(path, "wx", 0o644);
  let size = 0;
  let head: Buffer = Buffer.alloc(0);
  try {
    for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > limit) {
        throw tooLarge(limit);
      }
      if (head.length < 1024) {
        head = Buffer.concat([head, chunk]).subarray(0, 1024);
      }
      await handle.write(chunk);
    }
    await handle.sync();
  } finally {
    await handle.close();
  }
  return { size, head };
}

export function assertPdf(head: Buffer): void {
  if (!head.includes("%PDF-")) {
    throw new HttpError(415, "This file is not a PDF");
  }
}

export const moveInPlace = (from: string, to: string) => rename(from, to);
