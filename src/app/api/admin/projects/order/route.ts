import { z } from "zod";
import { getAdminProjects } from "~/server/admin-state";
import { adminRoute, readBody } from "~/server/http";
import { reorderProjects } from "~/server/projects";

const schema = z.object({ keys: z.array(z.string().max(200)).max(500) });

export const PUT = adminRoute(async (request) => {
  const { keys } = await readBody(request, schema);
  reorderProjects(keys);
  return { projects: getAdminProjects() };
});
