import type { ContentChanges, ContentData } from "~/lib/content";

/** Text fields that are saved with the "Save changes" button. */
export const fields = {
  "hero.name": { label: "Name", view: "home" },
  "hero.bio": { label: "Introduction", view: "home" },
  "sections.portfolioTitle": { label: "Projects heading", view: "projects" },
  "sections.experienceTitle": {
    label: "Experience heading",
    view: "experience",
  },
  "about.title": { label: "About heading", view: "about" },
  "about.description": { label: "About text", view: "about" },
  "site.email": { label: "E-mail address", view: "about" },
  "site.linkedIn": { label: "LinkedIn address", view: "about" },
  "location.city": { label: "City", view: "about" },
  "location.country": { label: "Country", view: "about" },
  "site.name": { label: "Website name", view: "about" },
  "site.description": { label: "Website description", view: "about" },
} as const;

export type FieldPath = keyof typeof fields;
export type View = (typeof fields)[FieldPath]["view"] | "statistics";

type Group = "hero" | "sections" | "about" | "site" | "location";

const split = (path: FieldPath) => path.split(".") as [Group, string];

export function readField(content: ContentData, path: FieldPath): string {
  const [group, name] = split(path);
  return String((content[group] as Record<string, unknown>)[name] ?? "");
}

/** One change per touched group; everything else in the group stays. */
export function writeFields(
  content: ContentData,
  values: Partial<Record<FieldPath, string>>
): ContentChanges {
  const changes: Record<string, object> = {};
  for (const [path, value] of Object.entries(values)) {
    const [group, name] = split(path as FieldPath);
    changes[group] = { ...(changes[group] ?? content[group]), [name]: value };
  }
  return changes as ContentChanges;
}
