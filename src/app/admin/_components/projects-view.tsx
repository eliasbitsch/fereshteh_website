"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import type { AdminProject } from "~/lib/projects";
import { useAdmin } from "../_lib/admin-store";
import { api } from "../_lib/api";
import { run } from "../_lib/run";
import { isImage, isPdf } from "../_lib/use-file-drop";
import type { useProjectUploads } from "../_lib/use-project-uploads";
import { ConfirmDialog } from "./confirm-dialog";
import { CoverDialog } from "./cover-dialog";
import { DropArea } from "./drop-area";
import { TextField } from "./field";
import { Panel } from "./panel";
import { ProjectDialog } from "./project-dialog";
import { ProjectRow } from "./project-row";
import { SortableList } from "./sortable-list";
import { UploadRow } from "./upload-row";

type Open =
  | { kind: "edit"; project: AdminProject }
  | { kind: "cover"; project: AdminProject; file?: File }
  | { kind: "replace"; project: AdminProject; file: File };

interface ProjectsViewProps {
  /** Lives in the editor, so uploads continue on the other pages. */
  uploads: ReturnType<typeof useProjectUploads>;
}

const routeOf = (key: string) => `/admin/projects/${encodeURIComponent(key)}`;

export function ProjectsView({ uploads }: ProjectsViewProps) {
  const { projects, deleted, changeProjects } = useAdmin();
  const [open, setOpen] = useState<Open | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<AdminProject | null>(null);
  const close = () => setOpen(null);

  const reorder = (keys: string[]) =>
    run(
      () =>
        changeProjects(
          () => api("PUT", "/admin/projects/order", { keys }),
          (all) =>
            [...all].sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key))
        ),
      { failure: "The new order was not saved" }
    );

  const restore = (key: string, title: string) =>
    run(() => changeProjects(() => api("POST", `${routeOf(key)}/restore`)), {
      failure: `${title} could not be restored`,
      success: `${title} is back on the website`,
    });

  const remove = ({ key, title }: AdminProject) =>
    run(
      () =>
        changeProjects(
          () => api("DELETE", routeOf(key)),
          (all) => all.filter((p) => p.key !== key)
        ),
      {
        failure: `${title} was not deleted`,
        success: `${title} was deleted`,
        undo: () => restore(key, title),
      }
    );

  const dropOn = (project: AdminProject, [file, ...others]: File[]) => {
    if (others.length > 0) {
      toast.error("Please drop one file at a time on a project");
    } else if (isPdf(file)) {
      setOpen({ kind: "replace", project, file });
    } else if (isImage(file)) {
      setOpen({ kind: "cover", project, file });
    } else {
      toast.error("Only PDF files and pictures can be used here");
    }
  };

  const items = projects.map((p) => ({ ...p, id: p.key, label: p.title }));
  return (
    <div className="flex flex-col gap-6">
      <Panel
        description="Drag the projects into the order visitors should see. Changes in this list are live right away."
        title="Projects"
      >
        <DropArea
          accept="application/pdf,.pdf"
          button="Choose PDFs"
          className="mb-4"
          hint="Each PDF becomes a project. Up to 200 MB."
          Icon={Icons.Upload}
          multiple
          onFiles={(files) => uploads.add(files)}
          title="Drop PDFs here to add projects"
        />
        {uploads.uploads.length > 0 ? (
          <ul aria-label="Uploads" className="mb-4 flex flex-col gap-2">
            {uploads.uploads.map((upload) => (
              <UploadRow
                key={upload.id}
                onCancel={() => uploads.cancel(upload.id)}
                onRetry={(target) => uploads.retry(upload.id, target)}
                upload={upload}
              />
            ))}
          </ul>
        ) : null}
        {items.length > 0 ? (
          <SortableList items={items} label="Projects" onReorder={reorder}>
            {(project, handle, moves) => (
              <ProjectRow
                handle={handle}
                moves={moves}
                onCover={() => setOpen({ kind: "cover", project })}
                onDelete={() => remove(project)}
                onEdit={() => setOpen({ kind: "edit", project })}
                onFiles={(files) => dropOn(project, files)}
                onReplace={() => {
                  setReplacing(project);
                  picker.current?.click();
                }}
                onRetry={() =>
                  run(
                    () =>
                      changeProjects(() =>
                        api("POST", `${routeOf(project.key)}/convert`)
                      ),
                    { failure: "The PDF could not be prepared" }
                  )
                }
                project={project}
              />
            )}
          </SortableList>
        ) : (
          <p className="py-6 text-center text-muted-fg text-sm">
            No projects yet. The section is hidden on the website until you add
            the first one.
          </p>
        )}
      </Panel>

      {deleted.length > 0 ? (
        <Panel
          description="Deleted projects are kept for 30 days."
          title="Recently deleted"
        >
          <ul className="flex flex-col divide-y">
            {deleted.map(({ key, title, deletedAt }) => (
              <li
                className="flex items-center justify-between gap-4 py-2.5"
                key={key}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm">{title}</p>
                  <p className="text-[0.8125rem] text-muted-fg">
                    Deleted on{" "}
                    {new Date(deletedAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                    })}
                  </p>
                </div>
                <Button
                  aria-label={`Restore ${title}`}
                  onClick={() => restore(key, title)}
                  size="sm"
                  variant="outline"
                >
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <Panel title="Section heading">
        <TextField path="sections.portfolioTitle" />
      </Panel>

      <input
        accept="application/pdf,.pdf"
        aria-hidden="true"
        className="hidden"
        onChange={(event) => {
          const [file] = event.target.files ?? [];
          if (file && replacing) {
            dropOn(replacing, [file]);
          }
          event.target.value = "";
        }}
        ref={picker}
        tabIndex={-1}
        type="file"
      />
      {open?.kind === "edit" ? (
        <ProjectDialog onClosed={close} project={open.project} />
      ) : null}
      {open?.kind === "cover" ? (
        <CoverDialog
          initialFile={open.file}
          onClosed={close}
          project={open.project}
        />
      ) : null}
      {open?.kind === "replace" ? (
        <ConfirmDialog
          confirm="Replace PDF"
          onClosed={close}
          onConfirm={() => uploads.add([open.file], open.project.key)}
          title={`Replace the PDF of ${open.project.title}?`}
        >
          “{open.file.name}” takes the place of the current PDF. Title, position
          and cover picture stay. Visitors see the current pages until the new
          ones are ready.
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
