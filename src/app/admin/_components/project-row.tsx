"use client";

import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import { Menu, type MenuItem } from "~/components/ui/menu";
import {
  type AdminProject,
  formatBytes,
  projectHref,
} from "~/lib/projects";
import { useFileDrop } from "../_lib/use-file-drop";
import { Progress } from "./progress";

interface ProjectRowProps {
  project: AdminProject;
  handle: React.ReactNode;
  moves: MenuItem[];
  onEdit: () => void;
  onCover: () => void;
  onReplace: () => void;
  onDelete: () => void;
  onRetry: () => void;
  onFiles: (files: File[]) => void;
}

export function ProjectRow({
  project,
  handle,
  moves,
  onEdit,
  onCover,
  onReplace,
  onDelete,
  onRetry,
  onFiles,
}: ProjectRowProps) {
  const { title, subtitle, coverPath } = project;
  const { isOver, dropProps } = useFileDrop(onFiles);
  return (
    <div
      {...dropProps}
      className="drop-target relative flex rounded-lg"
      data-over={isOver || undefined}
    >
      {handle}
      <div className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-1.5 sm:gap-4">
        <button
          aria-label={`Change cover picture of ${title}`}
          className="group relative aspect-video w-20 shrink-0 cursor-pointer overflow-hidden rounded-md bg-muted outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg sm:w-28"
          onClick={onCover}
          type="button"
        >
          {coverPath ? (
            <img
              alt=""
              className="size-full object-cover"
              draggable={false}
              src={coverPath}
            />
          ) : (
            <span className="flex size-full items-center justify-center text-muted-fg">
              <Icons.Image className="size-5" />
            </span>
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity duration-150 group-focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
            <Icons.Pencil className="size-4" />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-sm">{title}</p>
          {subtitle ? (
            <p className="truncate text-[0.8125rem] text-muted-fg">
              {subtitle}
            </p>
          ) : null}
          <Status onRetry={onRetry} project={project} />
        </div>
        <Button
          aria-label={`Edit ${title}`}
          className="max-sm:hidden"
          onClick={onEdit}
          size="sm"
          variant="outline"
        >
          Edit
        </Button>
        <Menu
          items={[
            { label: "Edit title", Icon: Icons.Pencil, onSelect: onEdit },
            {
              label: "Change cover picture",
              Icon: Icons.Image,
              onSelect: onCover,
            },
            { label: "Replace PDF", Icon: Icons.Upload, onSelect: onReplace },
            {
              label: "Open project page",
              Icon: Icons.ExternalLink,
              onSelect: () => window.open(projectHref(title), "_blank"),
            },
            ...moves,
            {
              label: "Delete",
              Icon: Icons.Trash,
              isDanger: true,
              onSelect: onDelete,
            },
          ]}
          label={`More actions for ${title}`}
          trigger={<Icons.Ellipsis className="size-4.5" />}
        />
      </div>
      {isOver ? (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-bg/90 font-medium text-sm">
          Drop a PDF to replace it, or a picture as the new cover
        </p>
      ) : null}
    </div>
  );
}

function Status({
  project: { conversion, pdfBytes, title },
  onRetry,
}: Pick<ProjectRowProps, "project" | "onRetry">) {
  const { state } = conversion;
  if (state === "ready") {
    return (
      <p className="mt-0.5 text-[0.8125rem] text-muted-fg">
        PDF, {formatBytes(pdfBytes)}
      </p>
    );
  }
  if (state === "error") {
    return (
      <p className="mt-0.5 text-[0.8125rem] text-danger" role="alert">
        {conversion.message}.{" "}
        <button
          className="cursor-pointer rounded-sm font-medium underline underline-offset-2 outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
          onClick={onRetry}
          type="button"
        >
          Try again
        </button>
      </p>
    );
  }
  const isRunning = state === "converting" && conversion.total > 0;
  const value = isRunning ? conversion.done / conversion.total : undefined;
  return (
    <div className="mt-1.5 max-w-72">
      <p className="mb-1.5 text-[0.8125rem] text-muted-fg tabular-nums">
        {value === undefined
          ? "Waiting to prepare the pages"
          : `Preparing the pages, ${Math.round(value * 100)}%`}
      </p>
      <Progress label={`Preparing ${title}`} value={value} />
    </div>
  );
}
