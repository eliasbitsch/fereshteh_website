"use client";

import { useState } from "react";
import { Icons } from "~/components/icons";
import { SkillMark } from "~/components/skill-mark";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";
import { detectSkillIcon } from "~/config/skill-icons";
import type { Skill } from "~/lib/content";
import { skillSchema } from "~/lib/content";
import { messageOf, upload } from "../_lib/api";
import { useUnloadGuard } from "../_lib/use-unload-guard";
import { DropArea } from "./drop-area";
import { Field, inputStyles } from "./field";
import { FormError } from "./form-error";
import { IconPicker } from "./icon-picker";

interface SkillDialogProps {
  onClosed: () => void;
  onSave: (skill: Skill) => Promise<void>;
  /** null adds a new skill */
  skill: Skill | null;
}

const empty: Skill = { name: "", icon: "", url: "" };

/** "figma.com" is what people type; the website needs the full address. */
const completeUrl = (url: string) => {
  const trimmed = url.trim();
  return trimmed && !/^[a-z]+:/i.test(trimmed) ? `https://${trimmed}` : trimmed;
};

export function SkillDialog({ skill, onSave, onClosed }: SkillDialogProps) {
  const original = skill ?? empty;
  const [draft, setDraft] = useState(original);
  /** Until an icon is chosen by hand, it follows the name. */
  const [isChosen, setIsChosen] = useState(Boolean(skill));
  const [errors, setErrors] = useState<{ name?: string; url?: string }>({});
  const [failure, setFailure] = useState("");
  const [state, setState] = useState<"editing" | "saving" | "saved">("editing");
  const isDirty =
    state !== "saved" && JSON.stringify(draft) !== JSON.stringify(original);
  useUnloadGuard(isDirty);

  const setName = (name: string) => {
    setErrors(({ name: _solved, ...rest }) => rest);
    setDraft((old) => ({
      ...old,
      name,
      icon: isChosen ? old.icon : detectSkillIcon(name),
    }));
  };
  const setIcon = (icon: string) => {
    setIsChosen(true);
    setDraft(({ customIcon: _old, ...rest }) => ({ ...rest, icon }));
  };

  const uploadIcon = async ([file]: File[]) => {
    setFailure("");
    try {
      const { iconPath } = await upload<{ iconPath: string }>(
        "PUT",
        "/admin/skill-icon",
        file
      );
      setIsChosen(true);
      setDraft((old) => ({ ...old, customIcon: iconPath }));
    } catch (error) {
      setFailure(messageOf(error));
    }
  };

  const save = async (form: HTMLFormElement) => {
    const next = {
      ...draft,
      name: draft.name.trim(),
      url: completeUrl(draft.url),
    };
    const check = skillSchema.safeParse(next);
    if (!check.success) {
      setErrors(
        Object.fromEntries(
          check.error.issues.map((i) => [String(i.path[0]), i.message])
        )
      );
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>("[aria-invalid]")?.focus()
      );
      return;
    }
    setState("saving");
    setFailure("");
    try {
      await onSave(next);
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
          <Button disabled={state === "saving"} form="skill-form" type="submit">
            {state === "saving" ? "Saving…" : "Save"}
          </Button>
        </>
      )}
      isBusy={state === "saving"}
      isDirty={isDirty}
      isDone={state === "saved"}
      onClosed={onClosed}
      title={skill ? "Edit skill" : "Add skill"}
    >
      <form
        className="flex flex-col gap-5"
        id="skill-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save(event.currentTarget);
        }}
      >
        <div className="flex items-end gap-4">
          <Field className="flex-1" error={errors.name} label="Name">
            {(control) => (
              <input
                {...control}
                className={inputStyles}
                data-autofocus
                onChange={(e) => setName(e.target.value)}
                value={draft.name}
              />
            )}
          </Field>
          <SkillMark
            className="mt-6.5 mb-0.5 size-9 self-start"
            skill={draft}
          />
        </div>
        <Field
          error={errors.url}
          hint="Optional. Opens when visitors click the icon."
          label="Website"
        >
          {(control) => (
            <input
              {...control}
              autoCapitalize="none"
              className={inputStyles}
              inputMode="url"
              onChange={(e) => {
                setErrors(({ url: _solved, ...rest }) => rest);
                setDraft((old) => ({ ...old, url: e.target.value }));
              }}
              placeholder="https://"
              spellCheck={false}
              value={draft.url}
            />
          )}
        </Field>
        <IconPicker
          onChange={setIcon}
          value={draft.customIcon ? null : draft.icon}
        />
        <DropArea
          accept="image/svg+xml,.svg"
          button="Choose SVG"
          hint="An SVG file, up to 1 MB"
          Icon={Icons.Upload}
          onFiles={uploadIcon}
          title="Or drop your own icon here"
        />
        <FormError>{failure}</FormError>
      </form>
    </Modal>
  );
}
