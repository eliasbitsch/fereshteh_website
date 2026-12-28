import Image from "next/image";
import Link from "next/link";
import { type Project, projectHref } from "~/lib/projects";

interface PortfolioCardProps {
  project: Project;
  /** Cards that are visible right after opening the page load at once. */
  isEarly?: boolean;
}

export function PortfolioCard({ project, isEarly }: PortfolioCardProps) {
  const { title, subtitle, coverPath } = project;
  return (
    <Link
      className="project-card group relative flex flex-col overflow-hidden rounded-xl border bg-card outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      data-umami-event="project-click"
      data-umami-event-title={title}
      href={projectHref(title)}
    >
      <div className="relative aspect-video overflow-hidden bg-muted">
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
            className="absolute inset-0 flex items-center justify-center font-semibold text-5xl text-muted-fg/50"
          >
            {title.charAt(0)}
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="line-clamp-2 font-medium text-base">{title}</h3>
        {subtitle ? (
          <p className="mt-1 line-clamp-2 text-muted-fg text-sm">{subtitle}</p>
        ) : null}
      </div>
    </Link>
  );
}
