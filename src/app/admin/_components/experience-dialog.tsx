"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";
import type { Experience } from "~/lib/content";
import { experienceSchema } from "~/lib/content";
import { messageOf } from "../_lib/api";
import { useUnloadGuard } from "../_lib/use-unload-guard";
import { Field, inputStyles } from "./field";
import { FormError } from "./form-error";
import { MonthField } from "./month-field";
import { TagInput } from "./tag-input";

interface ExperienceDialogProps {
  /** null adds a new entry */
  experience: Experience | null;
  onClosed: () => void;
  onSave: (experience: Experience) => Promise<void>;
}

const newExperience = (): Experience => ({
  id: `exp-${crypto.randomUUID?.() ?? Date.now()}`,
  title: "",
  company: "",
  startedAt: `${new Date().toISOString().slice(0, 7)}-01`,
  endedAt: null,
  description: "",
  skills: [],
});

type Errors = Partial<Record<keyof Experience, string>>;

function check(experience: Experience): Errors {
  const errors: Errors = {};
  const result = experienceSchema.safeParse(experience);
  for (const issue of result.error?.issues ?? []) {
    errors[issue.path[0] as keyof Experience] ??= issue.message;
  }
  const { startedAt, endedAt } = experience;
  if (endedAt && endedAt < startedAt) {
    errors.endedAt = "The end is before the start";
  }
  return errors;
}

export function ExperienceDialog({
  experience,
  onSave,
  onClosed,
}: ExperienceDialogProps) {
  const [original] = useState(() => experience ?? newExperience());
  const [draft, setDraft] = useState(original);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");
  const [state, setState] = useState<"editing" | "saving" | "saved">("editing");
  const isDirty =
    state !== "saved" && JSON.stringify(draft) !== JSON.stringify(original);
  useUnloadGuard(isDirty);

  const set = (change: Partial<Experience>) => {
    setDraft((old) => ({ ...old, ...change }));
    setErrors((old) => {
      const rest = { ...old };
      for (const key of Object.keys(change)) {
        delete rest[key];
      }
      return rest;
    });
  };

  const save = async (form: HTMLFormElement) => {
    const found = check(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>("[aria-invalid]")?.focus()
      );
      return;
    }
    setState("saving");
    setFailure("");
    try {
      await onSave(draft);
      setState("saved");
    } catch (error) {
      setFailure(messageOf(error));
      setState("editing");
    }
  };

  return (
    <Modal
      footer={(close) => (
        <>
          <Button onClick={close} variant="ghost">
            Cancel
          </Button>
          <Button
            disabled={state === "saving"}
            form="experience-form"
            type="submit"
          >
            {state === "saving" ? "Saving…" : "Save"}
          </Button>
        </>
      )}
      isBusy={state === "saving"}
      isDirty={isDirty}
      isDone={state === "saved"}
      onClosed={onClosed}
      title={experience ? "Edit experience" : "Add experience"}
      width="42rem"
    >
      <form
        className="grid gap-5 sm:grid-cols-2"
        id="experience-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save(event.currentTarget);
        }}
      >
        <Field error={errors.title} label="Job title">
          {(control) => (
            <input
              {...control}
              className={inputStyles}
              data-autofocus
              onChange={(e) => set({ title: e.target.value })}
              value={draft.title}
            />
          )}
        </Field>
        <Field error={errors.company} label="Company">
          {(control) => (
            <input
              {...control}
              className={inputStyles}
              onChange={(e) => set({ company: e.target.value })}
              value={draft.company}
            />
          )}
        </Field>
        <MonthField
          error={errors.startedAt}
          label="Start"
          onChange={(startedAt) => set({ startedAt })}
          value={draft.startedAt}
        />
        <div>
          {draft.endedAt ? (
            <MonthField
              error={errors.endedAt}
              label="End"
              onChange={(endedAt) => set({ endedAt })}
              value={draft.endedAt}
            />
          ) : (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-medium">End</p>
              <p className="text-muted-fg py-2 text-sm">Present</p>
            </div>
          )}
          <label className="mt-2 flex cursor-pointer items-center gap-2 py-1 text-sm">
            <input
              checked={draft.endedAt === null}
              className="accent-primary size-4"
              onChange={(e) =>
                set({
                  endedAt: e.target.checked
                    ? null
                    : (original.endedAt ?? newExperience().startedAt),
                })
              }
              type="checkbox"
            />
            I currently work here
          </label>
        </div>
        <Field
          className="sm:col-span-2"
          error={errors.description}
          label="Description"
        >
          {(control) => (
            <textarea
              {...control}
              className={`${inputStyles} field-sizing-content min-h-32 leading-relaxed`}
              onChange={(e) => set({ description: e.target.value })}
              rows={6}
              value={draft.description}
            />
          )}
        </Field>
        <div className="sm:col-span-2">
          <TagInput
            error={errors.skills}
            hint="Press Enter after each skill"
            label="Skills"
            onChange={(skills) => set({ skills })}
            tags={draft.skills}
          />
        </div>
        <div className="empty:hidden sm:col-span-2">
          <FormError>{failure}</FormError>
        </div>
      </form>
    </Modal>
  );
}
