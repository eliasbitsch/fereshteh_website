"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";
import { api, messageOf } from "../_lib/api";
import { Field } from "./field";
import { FormError } from "./form-error";
import { PasswordInput } from "./password-input";

const MIN_LENGTH = 12;

/** Only opened from the account menu; nobody is asked to change a password. */
export function PasswordDialog({ onClosed }: { onClosed: () => void }) {
  const [error, setError] = useState("");
  const [tooShort, setTooShort] = useState(false);
  const [state, setState] = useState<"editing" | "saving" | "saved">("editing");

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const { current, next } = Object.fromEntries(new FormData(form));
    if (String(next).length < MIN_LENGTH) {
      setTooShort(true);
      form.querySelector<HTMLElement>("[name=next]")?.focus();
      return;
    }
    setState("saving");
    setError("");
    try {
      await api("PUT", "/auth/password", { current, next });
      setState("saved");
      toast.success("Your new password is saved");
    } catch (failure) {
      setError(messageOf(failure));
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
            form="password-form"
            type="submit"
          >
            {state === "saving" ? "Saving…" : "Save password"}
          </Button>
        </>
      )}
      isBusy={state === "saving"}
      isDone={state === "saved"}
      onClosed={onClosed}
      title="Change password"
      width="26rem"
    >
      <form
        className="flex flex-col gap-5"
        id="password-form"
        method="post"
        onSubmit={save}
      >
        <Field label="Current password">
          {(control) => (
            <PasswordInput
              {...control}
              autoComplete="current-password"
              data-autofocus
              name="current"
              required
            />
          )}
        </Field>
        <Field
          error={
            tooShort
              ? `Please use at least ${MIN_LENGTH} characters.`
              : undefined
          }
          hint={`At least ${MIN_LENGTH} characters. A short sentence is easy to remember.`}
          label="New password"
        >
          {(control) => (
            <PasswordInput
              {...control}
              autoComplete="new-password"
              name="next"
              onChange={() => setTooShort(false)}
              required
            />
          )}
        </Field>
        <p className="text-muted-fg text-[0.8125rem] leading-snug">
          Other devices are signed out. You stay signed in here.
        </p>
        <FormError>{error}</FormError>
      </form>
    </Modal>
  );
}
