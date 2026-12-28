import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preload } from "react-dom";
import { Analytics } from "~/components/analytics";
import { projectHref } from "~/lib/projects";
import { getContent } from "~/server/content";
import { getProjectImages, getProjects } from "~/server/projects";
import { ProjectViewer } from "./_viewer/project-viewer";

export const dynamic = "force-dynamic";

async function findBySlug({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  let title = slug;
  try {
    title = decodeURIComponent(slug);
  } catch {
    // a lone "%" in the address
  }
  return getProjects().find((p) => p.title === title) ?? notFound();
}

export async function generateMetadata(
  props: PageProps<"/projects/[slug]">
): Promise<Metadata> {
  const project = await findBySlug(props);
  const description = project.subtitle ?? getContent().site.description;
  return {
    title: project.title,
    description,
    alternates: { canonical: projectHref(project.title) },
    openGraph: {
      title: project.title,
      description,
      images: project.coverPath ? [project.coverPath] : undefined,
    },
  };
}

export default async function ProjectPage(
  props: PageProps<"/projects/[slug]">
) {
  const project = await findBySlug(props);
  const images = await getProjectImages(project.key);
  if (images.kind === "pyramid") {
    // The browser picks the level that fits the screen before any script runs.
    const { base, manifest } = images;
    preload(`${base}/preview.webp`, { as: "image", fetchPriority: "high" });
    preload(`${base}/${manifest.levels[0]}-0-0.webp`, {
      as: "image",
      imageSizes: "min(100vw, max(1000px, 50vw))",
      imageSrcSet: manifest.levels
        .filter((width) => width <= manifest.tileWidth)
        .map((width) => `${base}/${width}-0-0.webp ${width}w`)
        .join(", "),
    });
  }
  return (
    <>
      <ProjectViewer images={images} project={project} />
      <Analytics />
    </>
  );
}
