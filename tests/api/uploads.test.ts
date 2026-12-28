// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Sandbox } from "../helpers";
import { createSandbox } from "../helpers";

describe("files from the upload folders", () => {
  let box: Sandbox;
  beforeEach(() => {
    box = createSandbox();
    box.write("public/projects/A B.pdf", "0123456789");
    box.write("public/projects/.trash/1/old.pdf", "deleted");
    box.write("src/content/data/content.json", "{}");
  });
  afterEach(() => box.cleanup());

  async function get(path: string[], headers = {}, query = "") {
    const { GET } = await import("~/app/uploads/[...path]/route");
    const request = new Request(`http://localhost/x${query}`, { headers });
    return GET(request, { params: Promise.resolve({ path }) });
  }

  it("sends a file and answers 304 when it did not change", async () => {
    const answer = await get(["projects", "A B.pdf"]);
    expect(answer.headers.get("content-type")).toBe("application/pdf");
    expect(await answer.text()).toBe("0123456789");
    const etag = answer.headers.get("etag")!;
    const again = await get(["projects", "A B.pdf"], { "if-none-match": etag });
    expect(again.status).toBe(304);
  });

  it("sends parts for PDF viewers", async () => {
    const answer = await get(["projects", "A B.pdf"], { range: "bytes=2-4" });
    expect(answer.status).toBe(206);
    expect(answer.headers.get("content-range")).toBe("bytes 2-4/10");
    expect(await answer.text()).toBe("234");
  });

  it("caches for long only when the address has a version", async () => {
    const cache = async (query: string) =>
      (await get(["projects", "A B.pdf"], {}, query)).headers.get(
        "cache-control"
      );
    expect(await cache("")).toContain("no-cache");
    expect(await cache("?v=1")).toContain("immutable");
  });

  it("never leaves the upload folders", async () => {
    for (const path of [
      ["..", "src", "content", "data", "content.json"],
      ["projects", "..", "..", "src", "content", "data", "content.json"],
      ["projects", ".trash", "1", "old.pdf"],
      ["content", "data"],
      ["projects"],
    ]) {
      expect((await get(path)).status).toBe(404);
    }
  });
});
