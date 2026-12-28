import { z } from "zod";
import { MIN_PASSWORD_LENGTH, setPasswordWithToken } from "~/server/auth";
import { HttpError, publicRoute, readBody } from "~/server/http";

const schema = z.object({
  token: z.string().min(1).max(200),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `At least ${MIN_PASSWORD_LENGTH} characters`)
    .max(1024),
});

/** Sets a new password with a one-time link from scripts/admin-link.ts. */
export const POST = publicRoute(async (request) => {
  const { token, password } = await readBody(request, schema);
  if (!(await setPasswordWithToken(token, password))) {
    throw new HttpError(410, "This link has expired or was already used");
  }
});
