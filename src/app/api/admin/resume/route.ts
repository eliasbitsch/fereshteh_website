import { existsSync } from "node:fs";
import { getResume, resumeFile } from "~/server/admin-state";
import { adminRoute } from "~/server/http";
import { moveToTrash } from "~/server/trash";
import { assertPdf, moveInPlace, receiveFile } from "~/server/upload";

const MAX_BYTES = 30 * 1024 * 1024;

export const PUT = adminRoute(async (request) => {
  const target = resumeFile();
  await receiveFile(
    request,
    { target, limit: MAX_BYTES },
    async (path, head) => {
      assertPdf(head);
      if (existsSync(target)) {
        moveToTrash(target);
      }
      await moveInPlace(path, target);
    }
  );
  return { resume: getResume() };
});
