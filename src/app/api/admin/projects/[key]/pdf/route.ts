import { enqueue } from "~/server/conversion";
import { pdfFile } from "~/server/project-files";
import { projectRoute } from "~/server/project-route";
import { moveToTrash } from "~/server/trash";
import {
  assertPdf,
  MAX_PDF_BYTES,
  moveInPlace,
  receiveFile,
} from "~/server/upload";

/**
 * Replaces the PDF of a project. Visitors keep seeing the previous images until
 * the new ones are ready.
 */
export const PUT = projectRoute(async (request, key) => {
  const target = pdfFile(key);
  await receiveFile(
    request,
    { target, limit: MAX_PDF_BYTES },
    async (path, head) => {
      assertPdf(head);
      moveToTrash(target);
      await moveInPlace(path, target);
    }
  );
  enqueue(key);
});
