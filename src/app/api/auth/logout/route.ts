import { cookies } from "next/headers";
import { destroySession, SESSION_COOKIE } from "~/server/auth";
import { publicRoute } from "~/server/http";

export const POST = publicRoute(async () => {
  const store = await cookies();
  destroySession(store.get(SESSION_COOKIE)?.value);
  store.delete(SESSION_COOKIE);
});
