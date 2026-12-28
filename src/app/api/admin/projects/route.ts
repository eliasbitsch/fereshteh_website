import { normalizeProjectFilename } from "~/lib/projects";
import { getProjectLists } from "~/server/admin-state";
import { enqueue } from "~/server/conversion";
import { adminRoute, HttpError } from "~/server/http";
import { publicDir } from "~/server/paths";
import {
  forgetMetadata,
  imageFolder,
  projectKeys,
} from "~/server/project-files";
import {
  assertPdf,
  MAX_PDF_BYTES,
  moveInPlace,
  receiveFile,
} from "~/server/upload";

export const GET = adminRoute(() => getProjectLists());

/** Readable and safe on every system; the file name becomes the first title. */
function keyFromFileName(name: string): string {
  const key = name
    .normalize("NFC")
    .replace(/\.pdf$/iu, "")
    .replace(/[^\p{L}\p{N} _()&+,.-]/gu, " ")
    .replace(/\s+/gu, " ")
    .replace(/^[. ]+|[. ]+$/gu, "")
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
  const assertFree = () => {
    const existing = projectKeys().find(
      (other) => imageFolder(other) === imageFolder(key)
    );
    if (existing) {
      const message = `There is already a project from "${existing}.pdf"`;
      throw new HttpError(409, message, { key: existing });
    }
  };
  assertFree();
  const target = publicDir("projects", `${key}.pdf`);
  await receiveFile(
    request,
    { target, limit: MAX_PDF_BYTES },
    async (path, head) => {
      assertPdf(head);
      assertFree();
      // A deleted project with this file name may have left its title behind.
      forgetMetadata(key);
      await moveInPlace(path, target);
    }
  );
  enqueue(key);
  return { key, ...getProjectLists() };
});
