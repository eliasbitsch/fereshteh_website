import { z } from "zod";
import { cancel } from "~/server/conversion";
import { readBody } from "~/server/http";
import { projectRoute } from "~/server/project-route";
import { deleteProject, updateProject } from "~/server/projects";

const schema = z.object({
  title: z.string().trim().min(1, "Please enter a title").max(150),
  subtitle: z.string().trim().max(300),
});

export const PATCH = projectRoute(async (request, key) => {
  updateProject(key, await readBody(request, schema));
});

/** Moves the project to the trash, see the restore route. */
export const DELETE = projectRoute((_request, key) => {
  cancel(key);
  deleteProject(key);
});
