import { existsSync } from "node:fs";
import sharp from "sharp";
import { bumpProfilePictureVersion, getRevision } from "~/server/content";
import { adminRoute, HttpError } from "~/server/http";
import { writeFileAtomic } from "~/server/json-store";
import { publicDir } from "~/server/paths";
import { moveToTrash } from "~/server/trash";
import { MAX_IMAGE_BYTES, receiveFile } from "~/server/upload";

const MAX_SIZE = 1200;

export const PUT = adminRoute(async (request) => {
  const target = publicDir("profile-picture", "fereshteh_portrait.avif");
  return receiveFile(
    request,
    { target, limit: MAX_IMAGE_BYTES },
    async (path) => {
      let picture: Buffer;
      try {
        picture = await sharp(path)
          .rotate()
          .resize(MAX_SIZE, MAX_SIZE, {
            fit: "inside",
            withoutEnlargement: true,
          })
          .avif({ quality: 85 })
          .toBuffer();
      } catch {
        throw new HttpError(415, "This picture could not be read");
      }
      if (existsSync(target)) {
        moveToTrash(target);
      }
      writeFileAtomic(target, picture);
      const content = bumpProfilePictureVersion();
      return { content, revision: getRevision(content) };
    }
  );
});
