import { enqueue } from "~/server/conversion";
import { projectRoute } from "~/server/project-route";
import { readManifest, restoreProject } from "~/server/projects";

export const POST = projectRoute(
  (_request, key) => {
    restoreProject(key);
    if (!readManifest(key)) {
      enqueue(key);
    }
  },
  { mustExist: false }
);
