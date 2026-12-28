import { z } from "zod";
import { contentChangesSchema } from "~/lib/content";
import { getRevision, RevisionConflict, saveChanges } from "~/server/content";
import { adminRoute, HttpError, readBody } from "~/server/http";

const schema = z.object({
  revision: z.string(),
  changes: contentChangesSchema,
});

/** Saves all changed parts together: either everything is stored or nothing. */
export const PATCH = adminRoute(async (request) => {
  const { revision, changes } = await readBody(request, schema);
  try {
    const content = saveChanges(changes, revision);
    return { content, revision: getRevision(content) };
  } catch (error) {
    if (error instanceof RevisionConflict) {
      throw new HttpError(
        409,
        "The content was changed somewhere else in the meantime"
      );
    }
    throw error;
  }
});
