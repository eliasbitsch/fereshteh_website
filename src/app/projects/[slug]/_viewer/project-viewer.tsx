"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { Icons } from "~/components/icons";
import { buttonStyles } from "~/components/ui/button";
import { cn } from "~/lib/cva";
import type { Project, ProjectImages } from "~/lib/projects";
import { createSheet } from "~/lib/sheet";
import { track } from "~/lib/track";
import { NotReady } from "./not-ready";
import { SheetView } from "./sheet-view";
import { useRefresh } from "./use-refresh";
import { useZoom } from "./use-zoom";
import { ZoomBar } from "./zoom-bar";

interface ProjectViewerProps {
  images: ProjectImages;
  project: Project;
}

export function ProjectViewer({ project, images }: ProjectViewerProps) {
  const router = useRouter();
  const sheet = useMemo(
    () => (images.kind === "none" ? null : createSheet(images)),
    [images]
  );
  // New projects start without pictures or with small ones; the page
  // switches to the better ones by itself and keeps its place.
  const isPreparing =
    images.kind === "none" ||
    (images.kind === "pyramid" && Boolean(images.manifest.draft));
  useRefresh(isPreparing);
  const scroller = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const zoom = useZoom({ scroller, page, ratio: sheet?.ratio ?? 0 });

  useEffect(() => {
    // Arrow keys, Page Up/Down, Home and End scroll the sheet right away. No
    // focus ring for that, nobody has used the keyboard yet.
    const box = scroller.current;
    if (box) {
      box.dataset.quietFocus = "";
      box.focus({ preventScroll: true });
      box.addEventListener("blur", () => delete box.dataset.quietFocus, {
        once: true,
      });
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        router.push("/#projects");
      }
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [router]);

  return (
    <main className="bg-bg fixed inset-0 flex flex-col">
      <header className="bg-bg landscape-phone:py-1 z-10 border-b px-[max(0.5rem,env(safe-area-inset-left))] py-2 sm:px-4">
        <div className="mx-auto flex max-w-7xl items-center gap-1 sm:gap-3">
          <Link
            aria-label="Back to all projects"
            className={cn(buttonStyles({ variant: "ghost" }), "px-3")}
            href="/#projects"
          >
            <Icons.ChevronLeft className="-ml-1 size-5" />
            <span className="max-sm:hidden">Back</span>
          </Link>
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold sm:text-xl">
            {project.title}
          </h1>
          {sheet ? <ZoomBar scroller={scroller} zoom={zoom} /> : null}
          <a
            aria-label="Download PDF"
            className={cn(buttonStyles({ variant: "outline" }), "px-3")}
            download={`${project.title}.pdf`}
            href={project.pdfPath}
            onClick={() => track("pdf-download", { title: project.title })}
          >
            <Icons.Download className="size-4.5" />
            <span className="max-sm:hidden">Download PDF</span>
          </a>
        </div>
      </header>
      {sheet ? (
        <SheetView
          page={page}
          scroller={scroller}
          sheet={sheet}
          title={project.title}
          zoom={zoom}
        />
      ) : (
        <NotReady project={project} />
      )}
    </main>
  );
}
