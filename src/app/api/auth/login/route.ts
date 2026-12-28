import { cookies } from "next/headers";
import { z } from "zod";
import {
  createSession,
  SESSION_COOKIE,
  SESSION_SECONDS,
  verifyLogin,
} from "~/server/auth";
import { HttpError, publicRoute, readBody } from "~/server/http";
import { createRateLimit } from "~/server/rate-limit";

const loginSchema = z.object({
  email: z.string().min(1).max(320),
  password: z.string().min(1).max(1024),
});

const byAddress = createRateLimit(10, 15 * 60);
const byAccount = createRateLimit(20, 15 * 60);

/** Traefik appends the real address as the last entry. */
const clientAddress = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";

export const POST = publicRoute(async (request) => {
  const { email, password } = await readBody(request, loginSchema);
  const address = clientAddress(request);
  const account = email.trim().toLowerCase();
  const wait = Math.max(byAddress.hit(address), byAccount.hit(account));
  if (wait > 0) {
    throw new HttpError(
      429,
      `Too many attempts. Please try again in ${Math.ceil(wait / 60)} minutes.`
    );
  }
  const verified = await verifyLogin(email, password);
  if (!verified) {
    // Same answer for unknown accounts, so nobody can find out who has one.
    throw new HttpError(401, "E-mail address or password is not correct");
  }
  byAddress.clear(address);
  byAccount.clear(account);
  (await cookies()).set(SESSION_COOKIE, createSession(verified), {
    httpOnly: true,
    secure: process.env.INSECURE_COOKIES !== "1",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
});
