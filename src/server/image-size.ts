import { statSync } from "node:fs";
import sharp from "sharp";

interface Size {
  height: number;
  width: number;
}

const cache = new Map<string, Size>();

/** Reads the header only; remembered per file version. */
export async function imageSize(path: string): Promise<Size> {
  const { mtimeMs, size } = statSync(path);
  const id = `${path}:${mtimeMs}:${size}`;
  let result = cache.get(id);
  if (!result) {
    const { width, height } = await sharp(path).metadata();
    result = { width: width ?? 1, height: height ?? 1 };
    cache.set(id, result);
  }
  return result;
}
