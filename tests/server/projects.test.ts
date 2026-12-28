// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Sandbox } from "../helpers";
import { createSandbox } from "../helpers";

const pixel = Buffer.from(
  "UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=",
  "base64"
);

const load = () => import("~/server/projects");
const titles = async () => (await load()).getProjects().map((p) => p.title);

const manifest = {
  format: 1,
  source: "x",
  revision: "abc123",
  width: 1200,
  height: 10_000,
  tileWidth: 2400,
  tileHeight: 1600,
  overlap: 2,
  levels: [1200],
  pages: 1,
  micro: "",
};

describe("project list (old content files must keep working)", () => {
  let box: Sandbox;
  beforeEach(() => {
    box = createSandbox({ withRealContent: true });
    for (const name of [
      "Aura Case Study",
      "ECOFIT",
      "HAPTO",
      "SPEEDSHOT",
      "SPOONS-Project",
    ]) {
      box.write(`public/projects/${name}.pdf`, "%PDF-1.4");
    }
    for (const base of [
      "aura-case-study",
      "ecofit",
      "hapto",
      "spoons-project",
    ]) {
      box.write(`public/projects-jpg/${base}-page-001.webp`, pixel);
      box.write(`public/projects-jpg/${base}-page-002.webp`, pixel);
      box.write(`public/projects-thumbnails/${base}.avif`);
      box.write(`public/projects-thumbnails/${base}.png`);
    }
  });
  afterEach(() => box.cleanup());

  it("keeps titles and saved order", async () => {
    expect(await titles()).toEqual([
      "Aura",
      "HAPTO",
      "SPOONS-Project",
      "ECOFIT",
      "SPEEDSHOT",
    ]);
  });

  it("keeps subtitle and download path", async () => {
    const [aura, hapto] = (await load()).getProjects();
    expect(aura.pdfPath).toBe("/projects/Aura%20Case%20Study.pdf");
    expect(hapto.subtitle).toBe("Using Haptic Feedback in the Car Seat");
  });

  it("finds images and covers of the previous version", async () => {
    const { getProjectImages, getProjects } = await load();
    const [aura] = getProjects();
    const images = await getProjectImages(aura.key);
    expect(images.kind === "legacy" && images.tiles.map((t) => t.src)).toEqual([
      "/projects-jpg/aura-case-study-page-001.webp",
      "/projects-jpg/aura-case-study-page-002.webp",
    ]);
    expect(aura.coverPath).toContain("/projects-thumbnails/aura-case-study.");
  });

  it("prefers the new images as soon as they are complete", async () => {
    const { getProjectImages } = await load();
    box.write("public/projects-jpg/hapto/manifest.json", manifest);
    expect(await getProjectImages("HAPTO")).toMatchObject({
      kind: "pyramid",
      base: "/projects-jpg/hapto/abc123",
    });
    box.write("public/projects-jpg/hapto/manifest.json", "{ broken");
    expect((await getProjectImages("HAPTO")).kind).toBe("legacy");
  });

  it("shows a draft, but does not count it as finished", async () => {
    const { getProjectImages } = await load();
    const { conversionState } = await import("~/server/conversion");
    const path = "public/projects-jpg/hapto/manifest.json";
    box.write(path, { ...manifest, draft: true });
    expect((await getProjectImages("HAPTO")).kind).toBe("pyramid");
    expect(conversionState("HAPTO").state).toBe("queued");
    box.write(path, manifest);
    expect(conversionState("HAPTO").state).toBe("ready");
  });

  it("removes only tiles nobody uses any more", async () => {
    const folder = "public/projects-jpg/hapto";
    box.write(`${folder}/manifest.json`, manifest);
    box.write(`${folder}/abc123/1200-0-0.webp`);
    box.write(`${folder}/def456/1200-0-0.webp`);
    box.write("public/projects-jpg/gone/abc123/1200-0-0.webp");
    (await load()).cleanUp();
    expect(box.exists(`${folder}/manifest.json`)).toBe(true);
    expect(box.exists(`${folder}/abc123/1200-0-0.webp`)).toBe(true);
    expect(box.exists(`${folder}/def456`)).toBe(false);
    expect(box.exists("public/projects-jpg/gone")).toBe(false);
    expect(box.exists("public/projects-jpg/hapto-page-001.webp")).toBe(true);
  });

  it("appends projects that are missing in the order file", async () => {
    box.write("public/projects/New One.pdf", "%PDF-1.4");
    expect((await titles()).at(-1)).toBe("New One");
  });

  it("saves a new order", async () => {
    const { reorderProjects } = await load();
    reorderProjects(["ECOFIT", "Aura Case Study"]);
    expect(await titles()).toEqual([
      "ECOFIT",
      "Aura",
      "HAPTO",
      "SPOONS-Project",
      "SPEEDSHOT",
    ]);
  });

  it("keeps the place and images of a renamed project", async () => {
    const { getProjectImages, updateProject } = await load();
    updateProject("HAPTO", { title: "Haptic seat", subtitle: "" });
    expect((await titles())[1]).toBe("Haptic seat");
    expect((await getProjectImages("HAPTO")).kind).toBe("legacy");
  });

  it("does not allow the same title twice", async () => {
    const { ProjectError, updateProject } = await load();
    const change = { title: "Aura", subtitle: "" };
    expect(() => updateProject("HAPTO", change)).toThrow(ProjectError);
  });

  it("deletes one project only and brings it back unchanged", async () => {
    const { deleteProject, restoreProject } = await load();
    deleteProject("HAPTO");
    expect(box.exists("public/projects/HAPTO.pdf")).toBe(false);
    expect(box.exists("public/projects-thumbnails/hapto.avif")).toBe(false);
    expect(box.exists("public/projects-jpg/ecofit-page-001.webp")).toBe(true);
    expect(await titles()).toEqual([
      "Aura",
      "SPOONS-Project",
      "ECOFIT",
      "SPEEDSHOT",
    ]);
    restoreProject("HAPTO");
    expect(box.read("public/projects/HAPTO.pdf")).toBe("%PDF-1.4");
    expect(box.exists("public/projects-thumbnails/hapto.avif")).toBe(true);
    expect((await titles())[1]).toBe("HAPTO");
  });

  it("creates card images without touching the originals", async () => {
    const { default: sharp } = await import("sharp");
    const png = await sharp({
      create: { width: 40, height: 40, channels: 3, background: "#808080" },
    })
      .png()
      .toBuffer();
    box.write("public/projects-thumbnails/hapto.png", png);
    const { findCover, prepareCards } = await import("~/server/covers");
    await prepareCards();
    expect(findCover(["hapto"])).toContain("/hapto.card.webp?v=");
    expect(box.exists("public/projects-thumbnails/hapto.png")).toBe(true);
  });
});
