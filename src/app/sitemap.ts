import type { MetadataRoute } from "next";
import { siteConfig } from "~/config/site";
import { projectHref } from "~/lib/projects";
import { getProjects } from "~/server/projects";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteConfig.url },
    ...getProjects().map(({ title }) => ({
      url: `${siteConfig.url}${projectHref(title)}`,
    })),
  ];
}
