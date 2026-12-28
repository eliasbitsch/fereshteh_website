import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSandbox, type Sandbox } from "./helpers";

const load = () => import("~/lib/projects-pdf");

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
    for (const base of ["aura-case-study", "ecofit", "hapto", "spoons-project"]) {
      box.write(`public/projects-jpg/${base}-page-001.webp`);
      box.write(`public/projects-jpg/${base}-page-002.webp`);
      box.write(`public/projects-thumbnails/${base}.avif`);
      box.write(`public/projects-thumbnails/${base}.png`);
    }
  });
  afterEach(() => box.cleanup());

  it("keeps titles and saved order", async () => {
    const { getProjectPdfItems } = await load();
    expect(getProjectPdfItems().map((i) => i.title)).toEqual([
      "Aura",
      "HAPTO",
      "SPOONS-Project",
      "ECOFIT",
      "SPEEDSHOT",
    ]);
  });

  it("keeps subtitle and download path", async () => {
    const { getProjectPdfItems } = await load();
    const [aura, hapto] = getProjectPdfItems();
    expect(aura.pdfPath).toBe("/projects/Aura Case Study.pdf");
    expect(hapto.subtitle).toBe("Using Haptic Feedback in the Car Seat");
  });

  it("finds legacy page images and thumbnails", async () => {
    const { getProjectPdfItems } = await load();
    const [aura] = getProjectPdfItems();
    expect(aura.imagePaths).toEqual([
      "/projects-jpg/aura-case-study-page-001.webp",
      "/projects-jpg/aura-case-study-page-002.webp",
    ]);
    expect(aura.thumbnailPath).toContain("/projects-thumbnails/aura-case-study.");
  });

  it("appends projects that are missing in the order file", async () => {
    box.write("public/projects/New One.pdf", "%PDF-1.4");
    const { getProjectPdfItems } = await load();
    expect(getProjectPdfItems().at(-1)?.title).toBe("New One");
  });

  it("saves a new order", async () => {
    const { getProjectPdfItems, saveProjectsOrder } = await load();
    saveProjectsOrder(["ECOFIT", "Aura"]);
    const titles = getProjectPdfItems().map((i) => i.title);
    expect(titles.slice(0, 2)).toEqual(["ECOFIT", "Aura"]);
    expect(titles).toHaveLength(5);
  });

  it("deletes PDF, images, status and thumbnails of one project only", async () => {
    box.write("public/projects-jpg/hapto.status.json", { status: "done" });
    const { deleteProjectPdf, getProjectPdfItems } = await load();
    deleteProjectPdf("HAPTO");
    expect(box.exists("public/projects/HAPTO.pdf")).toBe(false);
    expect(box.exists("public/projects-jpg/hapto-page-001.webp")).toBe(false);
    expect(box.exists("public/projects-jpg/hapto.status.json")).toBe(false);
    expect(box.exists("public/projects-thumbnails/hapto.avif")).toBe(false);
    expect(box.exists("public/projects-jpg/ecofit-page-001.webp")).toBe(true);
    expect(getProjectPdfItems()).toHaveLength(4);
  });
});
