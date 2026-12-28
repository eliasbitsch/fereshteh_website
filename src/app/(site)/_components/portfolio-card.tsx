import Image from "next/image";
import Link from "next/link";
import type { Project } from "~/lib/projects";
import { projectHref } from "~/lib/projects";

interface PortfolioCardProps {
  /** Cards that are visible right after opening the page load at once. */
  isEarly?: boolean;
  project: Project;
}

export function PortfolioCard({ project, isEarly }: PortfolioCardProps) {
  const { title, subtitle, coverPath } = project;
  return (
    <Link
      className="project-card group bg-card focus-visible:ring-primary focus-visible:ring-offset-bg relative flex flex-col overflow-hidden rounded-xl border outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2"
      data-umami-event="project-click"
      data-umami-event-title={title}
      href={projectHref(title)}
    >
      <div className="bg-muted relative aspect-video overflow-hidden">
        {coverPath ? (
          <Image
            alt=""
            className="project-cover object-cover"
            fill
            loading={isEarly ? "eager" : "lazy"}
            quality={85}
            sizes="(min-width: 1152px) 528px, (min-width: 640px) 50vw, 100vw"
            src={coverPath}
          />
        ) : (
          <span
            aria-hidden="true"
            className="text-muted-fg/50 absolute inset-0 flex items-center justify-center text-5xl font-semibold"
          >
            {title.charAt(0)}
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="line-clamp-2 text-base font-medium">{title}</h3>
        {subtitle ? (
          <p className="text-muted-fg mt-1 line-clamp-2 text-sm">{subtitle}</p>
        ) : null}
      </div>
    </Link>
  );
}
