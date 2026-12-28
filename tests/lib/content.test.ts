import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSandbox, type Sandbox } from "./helpers";

const FILE = "src/content/data/content.json";

describe("content store", () => {
  let box: Sandbox;
  beforeEach(() => {
    box = createSandbox({ withRealContent: true });
  });
  afterEach(() => box.cleanup());

  it("reads the existing content file without changing a character", async () => {
    const before = box.read(FILE);
    const { getContent } = await import("~/lib/content");
    expect(getContent()).toEqual(JSON.parse(before));
    expect(box.read(FILE)).toBe(before);
  });

  it("changes one section and leaves the rest untouched", async () => {
    const before = box.json(FILE);
    const { updateHero } = await import("~/lib/content");
    updateHero({ bio: "New bio" });
    const after = box.json(FILE);
    expect(after.hero).toEqual({ ...before.hero, bio: "New bio" });
    expect({ ...after, hero: null }).toEqual({ ...before, hero: null });
  });

  it("adds, edits, reorders and deletes experiences", async () => {
    const lib = await import("~/lib/content");
    const ids = lib.getContent().experiences.map((e) => e.id);
    const first = lib.getContent().experiences[0];
    lib.updateExperience({ ...first, title: "Changed" });
    expect(box.json(FILE).experiences[0].title).toBe("Changed");
    lib.updateExperience({ ...first, id: "new" });
    expect(box.json(FILE).experiences).toHaveLength(ids.length + 1);
    lib.deleteExperience("new");
    lib.reorderExperiences([...ids].reverse());
    expect(box.json(FILE).experiences.map((e: any) => e.id)).toEqual(
      [...ids].reverse()
    );
  });
});
