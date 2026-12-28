import { z } from "zod";
import type { Crop } from "~/server/covers";
import { removeCovers, saveCover } from "~/server/covers";
import { HttpError } from "~/server/http";
import { publicDir } from "~/server/paths";
import { imageFolder } from "~/server/project-files";
import { projectRoute } from "~/server/project-route";
import { MAX_IMAGE_BYTES, receiveFile } from "~/server/upload";

const fraction = z.coerce.number().min(0).max(1);
const cropSchema = z.tuple([fraction, fraction, fraction, fraction]);

/** `?crop=x,y,width,height` as fractions of the picture. */
function readCrop(request: Request): Crop | null {
  const value = new URL(request.url).searchParams.get("crop");
  if (!value) {
    return null;
  }
  const [x, y, width, height] = cropSchema.parse(value.split(","));
  return { x, y, width, height };
}

export const PUT = projectRoute(async (request, key) => {
  const crop = readCrop(request);
  const target = publicDir("projects-thumbnails", imageFolder(key));
  await receiveFile(
    request,
    { target, limit: MAX_IMAGE_BYTES },
    async (path) => {
      try {
        await saveCover(key, path, crop);
      } catch (error) {
        console.error("Cover upload failed:", error);
        throw new HttpError(415, "This picture could not be read");
      }
    }
  );
});

export const DELETE = projectRoute((_request, key) => removeCovers(key));
