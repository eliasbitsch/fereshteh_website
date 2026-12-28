// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sandbox } from "../helpers";
import { createSandbox } from "../helpers";

let session: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (session ? { value: session } : undefined),
  }),
}));
// Python is not needed here; the conversion has its own test.
vi.mock("node:child_process", async (original) => {
  const { EventEmitter } = await import("node:events");
  const spawn = () =>
    Object.assign(new EventEmitter(), {
      stdout: new EventEmitter(),
      stderr: new EventEmitter(),
      kill: () => true,
    });
  const actual = await original<object>();
  return { ...actual, default: { ...actual, spawn }, spawn };
});

const PDF = "%PDF-1.4 test";
const params = <T>(value: T) => ({ params: Promise.resolve(value) });

function request(
  method: string,
  body?: BodyInit,
  { url = "", site = "same-origin" } = {}
) {
  return new Request(`http://localhost/api${url}`, {
    method,
    body,
    headers: { "sec-fetch-site": site },
  });
}

describe("admin API", () => {
  let box: Sandbox;
  beforeEach(async () => {
    box = createSandbox({ withRealContent: true });
    const { createSession, createPasswordToken } = await import(
      "~/server/auth"
    );
    createPasswordToken("admin@example.test", { create: true });
    session = createSession("admin@example.test");
  });
  afterEach(() => box.cleanup());

  const upload = async (body: BodyInit, name = "New One.pdf", options = {}) => {
    const { POST } = await import("~/app/api/admin/projects/route");
    const url = `/x?name=${encodeURIComponent(name)}`;
    return POST(request("POST", body, { url, ...options }), params({}));
  };
  const files = async () => {
    const { list, publicDir } = await import("~/server/paths");
    return list(publicDir("projects")).filter((f) => f !== ".trash");
  };

  it("answers 401 to everyone who is not signed in", async () => {
    session = undefined;
    const { GET } = await import("~/app/api/admin/state/route");
    const { PATCH } = await import("~/app/api/admin/content/route");
    const { DELETE } = await import("~/app/api/admin/projects/[key]/route");
    const answers = [
      await GET(request("GET"), params({})),
      await PATCH(request("PATCH", "{}"), params({})),
      await DELETE(request("DELETE"), params({ key: "HAPTO" })),
      await upload(PDF),
    ];
    expect(answers.map((a) => a.status)).toEqual([401, 401, 401, 401]);
    expect(await files()).toEqual([]);
  });

  it("blocks requests from other websites", async () => {
    const answer = await upload(PDF, "a.pdf", { site: "cross-site" });
    expect(answer.status).toBe(403);
    expect(await files()).toEqual([]);
  });

  it("adds a project from a PDF", async () => {
    const answer = await upload(PDF);
    expect(answer.status).toBe(200);
    const { projects } = await answer.json();
    expect(projects.at(-1)).toMatchObject({ key: "New One", title: "New One" });
    expect(box.read("public/projects/New One.pdf")).toBe(PDF);
  });

  it("refuses files that are not a PDF and leaves nothing behind", async () => {
    const answer = await upload("just text", "text.pdf");
    expect(answer.status).toBe(415);
    expect((await answer.json()).error).toBe("This file is not a PDF");
    expect(await files()).toEqual([]);
  });

  it("does not overwrite an existing project", async () => {
    await upload(PDF);
    const answer = await upload("%PDF-1.4 other", "new one.PDF");
    expect(answer.status).toBe(409);
    expect((await answer.json()).key).toBe("New One");
    expect(box.read("public/projects/New One.pdf")).toBe(PDF);
  });

  it("keeps file names inside the project folder", async () => {
    await upload(PDF, "../../src/$(touch x)`evil`.pdf");
    const [name] = await files();
    expect(name).toMatch(/^[\w .()-]+\.pdf$/u);
  });

  it("keeps the current PDF when an upload breaks off", async () => {
    await upload(PDF);
    const { PUT } = await import("~/app/api/admin/projects/[key]/pdf/route");
    const broken = new ReadableStream({
      pull(controller) {
        controller.error(new Error("connection lost"));
      },
    });
    const init = { method: "PUT", body: broken, duplex: "half" };
    const answer = await PUT(
      new Request("http://localhost/", {
        ...init,
        headers: { "sec-fetch-site": "same-origin" },
      } as RequestInit),
      params({ key: "New One" })
    );
    expect(answer.status).toBe(500);
    expect(await files()).toEqual(["New One.pdf"]);
    expect(box.read("public/projects/New One.pdf")).toBe(PDF);
  });

  it("reports a conflict instead of overwriting newer content", async () => {
    const { PATCH } = await import("~/app/api/admin/content/route");
    const { getContent } = await import("~/server/content");
    const body = JSON.stringify({
      revision: "outdated",
      changes: { about: getContent().about },
    });
    const answer = await PATCH(request("PATCH", body), params({}));
    expect(answer.status).toBe(409);
  });

  it("refuses SVG icons with scripts", async () => {
    const { PUT } = await import("~/app/api/admin/skill-icon/route");
    const bad = '<svg xmlns="http://www.w3.org/2000/svg" onload="x()"/>';
    expect((await PUT(request("PUT", bad), params({}))).status).toBe(415);
    const good = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    const answer = await PUT(request("PUT", good), params({}));
    expect((await answer.json()).iconPath).toMatch(/^\/icons\/skill-/u);
  });
});
