import { cookies } from "next/headers";
import { z } from "zod";
import {
  changePassword,
  MIN_PASSWORD_LENGTH,
  SESSION_COOKIE,
  setPasswordWithToken,
  validateSession,
} from "~/server/auth";
import { adminRoute, HttpError, publicRoute, readBody } from "~/server/http";
import { createRateLimit } from "~/server/rate-limit";

const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `At least ${MIN_PASSWORD_LENGTH} characters`)
  .max(1024);
const schema = z.object({
  token: z.string().min(1).max(200),
  password: newPassword,
});
const changeSchema = z.object({
  current: z.string().min(1).max(1024),
  next: newPassword,
});

/** An open browser must not become a way to guess the password. */
const byAccount = createRateLimit(10, 15 * 60);

/** Sets a new password with a one-time link from scripts/admin-link.ts. */
export const POST = publicRoute(async (request) => {
  const { token, password } = await readBody(request, schema);
  if (!(await setPasswordWithToken(token, password))) {
    throw new HttpError(410, "This link has expired or was already used");
  }
});

/** Changes the password of the person who is signed in. */
export const PUT = adminRoute(async (request) => {
  const { current, next } = await readBody(request, changeSchema);
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const email = validateSession(token)?.email ?? "";
  const wait = byAccount.hit(email);
  if (wait > 0) {
    throw new HttpError(
      429,
      `Too many attempts. Please try again in ${Math.ceil(wait / 60)} minutes.`
    );
  }
  if (!(await changePassword(token, current, next))) {
    // Not 401: that would ask the person to sign in again.
    throw new HttpError(422, "The current password is not correct");
  }
  byAccount.clear(email);
});
