import { createHash } from "node:crypto";
import type { ContentChanges, ContentData } from "~/lib/content";
import { contentSchema } from "~/lib/content";
import { readJson, writeJson } from "./json-store";
import { dataFile } from "./paths";

const file = () => dataFile("content.json");

const emptyContent: ContentData = {
  hero: {
    name: "Your Name",
    bio: "Your bio goes here.",
    availableForWork: false,
    showResumeButton: false,
  },
  sections: { portfolioTitle: "Projects", experienceTitle: "Experience" },
  about: { title: "About me", description: "" },
  site: { name: "Your Name", description: "", email: "", linkedIn: "" },
  location: { city: "Vienna", country: "Austria" },
  experiences: [],
  skills: [],
};

/** Fills in parts that older files do not have yet; never changes the file. */
export function getContent(): ContentData {
  return { ...emptyContent, ...readJson<Partial<ContentData>>(file(), {}) };
}

export const getRevision = (content = getContent()): string =>
  createHash("sha256")
    .update(JSON.stringify(content))
    .digest("hex")
    .slice(0, 16);

export class RevisionConflict extends Error {}

/**
 * Saves the changed parts in one write. `revision` is the state the editor
 * started from: if someone saved in between, nothing is overwritten.
 */
export function saveChanges(
  changes: ContentChanges,
  revision?: string
): ContentData {
  const current = getContent();
  if (revision && revision !== getRevision(current)) {
    throw new RevisionConflict();
  }
  const next = contentSchema.parse({ ...current, ...changes });
  // The picture version belongs to the upload, not to the text form.
  next.site.profilePictureVersion = current.site.profilePictureVersion;
  writeJson(file(), next);
  return next;
}

export function bumpProfilePictureVersion(): ContentData {
  const content = getContent();
  content.site = {
    ...content.site,
    profilePictureVersion: (content.site.profilePictureVersion ?? 1) + 1,
  };
  writeJson(file(), content);
  return content;
}
