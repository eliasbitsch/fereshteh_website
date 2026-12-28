/** An answer of the server that is not a success, with a readable message. */
export class ApiError extends Error {
  readonly status: number;
  readonly data: Record<string, unknown>;

  constructor(status: number, message: string, data = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

const OFFLINE = "No connection to the server. Please check your internet.";
const EXPIRED = "admin:signed-out";

/** Tells the editor that the session ended, so it can ask for the password. */
export const onSignedOut = (listener: () => void) => {
  addEventListener(EXPIRED, listener);
  return () => removeEventListener(EXPIRED, listener);
};

function read<T>(status: number, text: string): T {
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text);
  } catch {
    // e.g. an error page of the proxy
  }
  if (status >= 200 && status < 300) {
    return data as T;
  }
  if (status === 401) {
    dispatchEvent(new Event(EXPIRED));
  }
  const message = data.error ?? `The server answered with an error (${status})`;
  throw new ApiError(status, String(message), data);
}

export async function api<T = unknown>(
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, OFFLINE);
  }
  return read<T>(response.status, await response.text());
}

interface UploadOptions {
  signal?: AbortSignal;
  /** 0 to 1 */
  onProgress?: (progress: number) => void;
}

/** Sends a file as it is. XMLHttpRequest, because fetch reports no progress. */
export function upload<T = unknown>(
  method: string,
  path: string,
  file: File,
  { signal, onProgress }: UploadOptions = {}
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, `/api${path}`);
    request.setRequestHeader(
      "Content-Type",
      file.type || "application/octet-stream"
    );
    request.upload.onprogress = ({ loaded, total }) =>
      onProgress?.(total ? loaded / total : 0);
    request.onload = () => {
      try {
        resolve(read<T>(request.status, request.responseText));
      } catch (error) {
        reject(error);
      }
    };
    request.onerror = () => reject(new ApiError(0, OFFLINE));
    request.onabort = () => reject(new DOMException("Cancelled", "AbortError"));
    signal?.addEventListener("abort", () => request.abort(), { once: true });
    request.send(file);
  });
}

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong";

export const isAbort = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "AbortError";
