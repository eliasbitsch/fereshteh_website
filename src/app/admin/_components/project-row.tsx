"use client";

import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import type { MenuItem } from "~/components/ui/menu";
import { Menu } from "~/components/ui/menu";
import type { AdminProject } from "~/lib/projects";
import { formatBytes, projectHref } from "~/lib/projects";
import { useFileDrop } from "../_lib/use-file-drop";

interface ProjectRowProps {
  handle: React.ReactNode;
  moves: MenuItem[];
  onCover: () => void;
  onDelete: () => void;
  onEdit: () => void;
  onFiles: (files: File[]) => void;
  onReplace: () => void;
  onRetry: () => void;
  project: AdminProject;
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
          className="group bg-muted focus-visible:ring-primary focus-visible:ring-offset-bg relative aspect-video w-20 shrink-0 cursor-pointer overflow-hidden rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 sm:w-28"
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
            <span className="text-muted-fg flex size-full items-center justify-center">
              <Icons.Image className="size-5" />
            </span>
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity duration-150 group-focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
            <Icons.Pencil className="size-4" />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{title}</p>
          {subtitle ? (
            <p className="text-muted-fg truncate text-[0.8125rem]">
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
        <p className="bg-bg/90 pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg text-sm font-medium">
          Drop a PDF to replace it, or a picture as the new cover
        </p>
      ) : null}
    </div>
  );
}

function Status({
  project: { conversion, pdfBytes },
  onRetry,
}: Pick<ProjectRowProps, "project" | "onRetry">) {
  const { state } = conversion;
  if (state === "ready") {
    return (
      <p className="text-muted-fg mt-0.5 text-[0.8125rem]">
        PDF, {formatBytes(pdfBytes)}
      </p>
    );
  }
  if (state === "error") {
    return (
      <p className="text-danger mt-0.5 text-[0.8125rem]" role="alert">
        {conversion.message}.{" "}
        <button
          className="focus-visible:ring-primary cursor-pointer rounded-sm font-medium underline underline-offset-2 outline-hidden focus-visible:ring-2"
          onClick={onRetry}
          type="button"
        >
          Try again
        </button>
      </p>
    );
  }
  let text = "Waiting to prepare the PDF";
  if (state === "converting") {
    const { done, total, isVisible } = conversion;
    const percent = total > 0 ? `, ${Math.floor((done / total) * 100)}%` : "";
    text = isVisible
      ? `PDF is still being optimised${percent}. Visitors can already see it.`
      : "Preparing the PDF. It is visible in a few seconds.";
  }
  return (
    <p
      className="text-muted-fg mt-0.5 flex items-start gap-1.5 text-[0.8125rem] tabular-nums"
      data-testid="preparing"
    >
      <Icons.Spinner className="mt-0.5 size-3.5 shrink-0 animate-spin" />
      {text}
    </p>
  );
}
