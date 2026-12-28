import { enqueue } from "~/server/conversion";
import { projectRoute } from "~/server/project-route";

/** Tries a failed conversion again. */
export const POST = projectRoute((_request, key) => enqueue(key));
