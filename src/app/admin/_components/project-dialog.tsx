"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";
import type { AdminProject } from "~/lib/projects";
import { useAdmin } from "../_lib/admin-store";
import { api, messageOf } from "../_lib/api";
import { useUnloadGuard } from "../_lib/use-unload-guard";
import { Field, inputStyles } from "./field";
import { FormError } from "./form-error";

interface ProjectDialogProps {
  onClosed: () => void;
  project: AdminProject;
}

export function ProjectDialog({ project, onClosed }: ProjectDialogProps) {
  const { changeProjects } = useAdmin();
  const [title, setTitle] = useState(project.title);
  const [subtitle, setSubtitle] = useState(project.subtitle ?? "");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const isRenamed = title.trim() !== project.title;
  const isDirty =
    !isSaved && (isRenamed || subtitle.trim() !== (project.subtitle ?? ""));
  useUnloadGuard(isDirty);

  const save = async () => {
    if (!title.trim()) {
      setError("Please enter a title");
      return false;
    }
    setIsBusy(true);
    setError("");
    try {
      const path = `/admin/projects/${encodeURIComponent(project.key)}`;
      await changeProjects(() => api("PATCH", path, { title, subtitle }));
      setIsSaved(true);
      return true;
    } catch (failure) {
      setError(messageOf(failure));
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal
      footer={(close) => (
        <>
          <Button onClick={close} variant="ghost">
            Cancel
          </Button>
          <Button disabled={isBusy} form="project-form" type="submit">
            {isBusy ? "Saving…" : "Save"}
          </Button>
        </>
      )}
      isBusy={isBusy}
      isDirty={isDirty}
      isDone={isSaved}
      onClosed={onClosed}
      title="Edit project"
    >
      <form
        className="flex flex-col gap-5"
        id="project-form"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Field
          hint={
            isRenamed
              ? "The title is part of the page address. Links you already shared will stop working."
              : undefined
          }
          label="Title"
        >
          {(control) => (
            <input
              {...control}
              className={inputStyles}
              data-autofocus
              maxLength={150}
              onChange={(e) => setTitle(e.target.value)}
              value={title}
            />
          )}
        </Field>
        <Field hint="Optional, shown below the title" label="Subtitle">
          {(control) => (
            <input
              {...control}
              className={inputStyles}
              maxLength={300}
              onChange={(e) => setSubtitle(e.target.value)}
              value={subtitle}
            />
          )}
        </Field>
        <FormError>{error}</FormError>
      </form>
    </Modal>
  );
}
