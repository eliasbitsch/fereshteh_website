import { existsSync } from "node:fs";
import { normalizeProjectFilename } from "~/lib/projects";
import { getAdminProjects } from "~/server/admin-state";
import { enqueue } from "~/server/conversion";
import { adminRoute, HttpError } from "~/server/http";
import { publicDir } from "~/server/paths";
import { imageFolder, projectKeys } from "~/server/project-files";
import {
  assertPdf,
  MAX_PDF_BYTES,
  moveInPlace,
  receiveFile,
} from "~/server/upload";

export const GET = adminRoute(() => ({ projects: getAdminProjects() }));

/** Readable and safe on every system; the file name becomes the first title. */
function keyFromFileName(name: string): string {
  const key = name
    .normalize("NFC")
    .replace(/\.pdf$/i, "")
    .replace(/[^\p{L}\p{N} _()&+,.-]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "")
    .slice(0, 100)
    .trim();
  if (!normalizeProjectFilename(key)) {
    throw new HttpError(400, "Please give the file a name with letters");
  }
  return key;
}

/** Adds a project. Body: the PDF itself, `?name=` the original file name. */
export const POST = adminRoute(async (request) => {
  const name = new URL(request.url).searchParams.get("name") ?? "";
  const key = keyFromFileName(name);
  const isTaken = () =>
    projectKeys().some((other) => imageFolder(other) === imageFolder(key));
  const conflict = () =>
    new HttpError(409, `There is already a project from "${key}.pdf"`, { key });
  if (isTaken()) {
    throw conflict();
  }
  const target = publicDir("projects", `${key}.pdf`);
  await receiveFile(
    request,
    { target, limit: MAX_PDF_BYTES },
    async (path, head) => {
      assertPdf(head);
      if (isTaken() || existsSync(target)) {
        throw conflict();
      }
      await moveInPlace(path, target);
    }
  );
  enqueue(key);
  return { key, projects: getAdminProjects() };
});
