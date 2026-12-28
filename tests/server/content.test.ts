// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Sandbox } from "../helpers";
import { createSandbox } from "../helpers";

const FILE = "src/content/data/content.json";
const load = () => import("~/server/content");

describe("content store (old content files must keep working)", () => {
  let box: Sandbox;
  beforeEach(() => {
    box = createSandbox({ withRealContent: true });
  });
  afterEach(() => box.cleanup());

  it("reads the existing content file without changing a character", async () => {
    const before = box.read(FILE);
    const { getContent } = await load();
    expect(getContent()).toEqual(JSON.parse(before));
    expect(box.read(FILE)).toBe(before);
  });

  it("changes one section and leaves the rest untouched", async () => {
    const before = box.json(FILE);
    const { saveChanges } = await load();
    saveChanges({ hero: { ...before.hero, bio: "New bio" } });
    const after = box.json(FILE);
    expect(after.hero).toEqual({ ...before.hero, bio: "New bio" });
    expect({ ...after, hero: null }).toEqual({ ...before, hero: null });
  });

  it("adds, edits, reorders and deletes experiences", async () => {
    const { getContent, saveChanges } = await load();
    const saved = () => box.json(FILE).experiences;
    const original = getContent().experiences;
    const [first, ...others] = original;

    saveChanges({ experiences: [{ ...first, title: "Changed" }, ...others] });
    expect(saved()[0].title).toBe("Changed");
    saveChanges({ experiences: [...original, { ...first, id: "new" }] });
    expect(saved()).toHaveLength(original.length + 1);
    saveChanges({ experiences: [...original].reverse() });
    expect(saved()).toEqual([...original].reverse());
  });

  it("keeps fields it does not know", async () => {
    box.write(FILE, { ...box.json<object>(FILE), later: { a: 1 } });
    const { getContent, saveChanges } = await load();
    saveChanges({ about: { ...getContent().about, title: "Hi", extra: 1 } });
    expect(box.json(FILE).later).toEqual({ a: 1 });
    expect(box.json(FILE).about.extra).toBe(1);
  });

  it("refuses to overwrite changes made somewhere else", async () => {
    const { getContent, getRevision, RevisionConflict, saveChanges } =
      await load();
    const { hero, about } = getContent();
    const revision = getRevision();
    saveChanges({ hero: { ...hero, bio: "From another tab" } }, revision);
    expect(() => saveChanges({ about }, revision)).toThrow(RevisionConflict);
    expect(box.json(FILE).hero.bio).toBe("From another tab");
  });

  it("changes nothing when a value is not valid", async () => {
    const before = box.read(FILE);
    const { getContent, saveChanges } = await load();
    const { hero } = getContent();
    expect(() => saveChanges({ hero: { ...hero, name: "" } })).toThrow();
    expect(box.read(FILE)).toBe(before);
  });

  it("reports a damaged file instead of replacing it with defaults", async () => {
    box.write(FILE, '{"hero": ');
    const { getContent } = await load();
    expect(() => getContent()).toThrow();
    expect(box.read(FILE)).toBe('{"hero": ');
  });
});
