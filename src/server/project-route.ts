import { getAdminProjects } from "./admin-state";
import { adminRoute, HttpError } from "./http";
import { projectKeys } from "./project-files";
import { ProjectError } from "./projects";

interface Params {
  key: string;
}

/**
 * Route for one existing project. The key is only ever compared with the files
 * that exist, so it can never point outside the project folder.
 * Answers with the fresh project list.
 */
export function projectRoute(
  action: (request: Request, key: string) => unknown,
  { mustExist = true } = {}
) {
  return adminRoute<Params>(async (request, { key: rawKey }) => {
    const key = decodeURIComponent(rawKey);
    if (mustExist && !projectKeys().includes(key)) {
      throw new HttpError(404, "This project no longer exists");
    }
    try {
      await action(request, key);
    } catch (error) {
      throw error instanceof ProjectError
        ? new HttpError(409, error.message)
        : error;
    }
    return { projects: getAdminProjects() };
  });
}
