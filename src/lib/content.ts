import { z } from "zod";

/**
 * Shape of src/content/data/content.json. Shared by the site, the admin forms
 * and the API. Unknown fields are kept (looseObject), so nothing gets lost.
 */
const text = (max: number) => z.string().max(max, `At most ${max} characters`);
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/u, "Please enter a date")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Please enter a date");

const webUrl = z
  .string()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), {
    message: "Must start with https://",
  });

export const heroSchema = z.looseObject({
  name: text(120).min(1, "Please enter a name"),
  bio: text(2000),
  availableForWork: z.boolean(),
  showResumeButton: z.boolean(),
});

export const sectionsSchema = z.looseObject({
  portfolioTitle: text(120),
  experienceTitle: text(120),
});

export const aboutSchema = z.looseObject({
  title: text(120),
  description: text(5000),
});

export const siteSchema = z.looseObject({
  name: text(120),
  description: text(300),
  email: z.union([
    z.literal(""),
    z.email("Please enter a valid e-mail address"),
  ]),
  linkedIn: webUrl,
  profilePictureVersion: z.number().int().optional(),
});

export const locationSchema = z.looseObject({
  city: text(120),
  country: text(120),
});

export const experienceSchema = z.looseObject({
  id: z.string().min(1).max(80),
  title: text(200).min(1, "Please enter a job title"),
  company: text(200),
  startedAt: day,
  endedAt: day.nullable(),
  description: text(5000),
  skills: z.array(text(80)).max(60),
});

export const skillSchema = z.looseObject({
  name: text(80).min(1, "Please enter a name"),
  icon: z.string().max(80),
  url: webUrl,
  customIcon: z
    .string()
    .regex(/^\/icons\/[\w.-]+$/u)
    .optional(),
});

export const contentSchema = z.looseObject({
  hero: heroSchema,
  sections: sectionsSchema,
  about: aboutSchema,
  site: siteSchema,
  location: locationSchema,
  experiences: z.array(experienceSchema).max(100),
  skills: z.array(skillSchema).max(100),
});

/** Parts that can be saved together in one step. */
export const contentChangesSchema = contentSchema.partial().strict();

export type ContentData = z.infer<typeof contentSchema>;
export type ContentChanges = z.infer<typeof contentChangesSchema>;
export type Experience = z.infer<typeof experienceSchema>;
export type Skill = z.infer<typeof skillSchema>;
