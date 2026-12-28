import { cookies } from "next/headers";
import { z } from "zod";
import { SESSION_COOKIE, validateSession } from "./auth";

/** An error whose message is meant for the person in front of the screen. */
export class HttpError extends Error {
  readonly status: number;
  readonly data?: Record<string, unknown>;

  constructor(status: number, message: string, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

type Handler<P> = (request: Request, params: P) => unknown | Promise<unknown>;

interface Context<P> {
  params: Promise<P>;
}

function toResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json(
      { error: error.message, ...error.data },
      { status: error.status }
    );
  }
  if (error instanceof z.ZodError) {
    const [issue] = error.issues;
    const field = issue?.path.join(" > ");
    return Response.json(
      { error: field ? `${field}: ${issue.message}` : "Invalid request" },
      { status: 400 }
    );
  }
  console.error("Request failed:", error);
  return Response.json(
    { error: "Something went wrong on the server. Nothing was changed." },
    { status: 500 }
  );
}

/** Another website must not be able to trigger changes with the admin's cookie. */
export function assertSameOrigin(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD") {
    return;
  }
  const site = request.headers.get("sec-fetch-site");
  if (site) {
    if (site !== "same-origin") {
      throw new HttpError(403, "Request from another site was blocked");
    }
    return;
  }
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!(origin && host && new URL(origin).host === host)) {
    throw new HttpError(403, "Request from another site was blocked");
  }
}

/** Route for everyone: turns results and errors into JSON responses. */
export function publicRoute<P = unknown>(handler: Handler<P>) {
  return async (request: Request, context: Context<P>): Promise<Response> => {
    try {
      assertSameOrigin(request);
      const result = await handler(request, await context?.params);
      return result instanceof Response
        ? result
        : Response.json(result ?? { ok: true }, {
            headers: { "Cache-Control": "no-store" },
          });
    } catch (error) {
      return toResponse(error);
    }
  };
}

/** Route for signed-in admins only. */
export function adminRoute<P = unknown>(handler: Handler<P>) {
  return publicRoute<P>(async (request, params) => {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!validateSession(token)) {
      throw new HttpError(401, "Please sign in again");
    }
    return handler(request, params);
  });
}

const MAX_JSON_BYTES = 1024 * 1024;

/** Stops reading once the limit is reached, whatever the headers claim. */
async function readText(request: Request): Promise<string> {
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  const body = (request.body ?? []) as unknown as AsyncIterable<Uint8Array>;
  for await (const chunk of body) {
    size += chunk.byteLength;
    if (size > MAX_JSON_BYTES) {
      throw new HttpError(413, "The request is too large");
    }
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

export async function readBody<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<T> {
  const text = await readText(request);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid request");
  }
  return schema.parse(body);
}
