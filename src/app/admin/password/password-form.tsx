"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { Field } from "../_components/field";
import { FormError } from "../_components/form-error";
import { PasswordInput } from "../_components/password-input";
import { api, messageOf } from "../_lib/api";

const MIN_LENGTH = 12;

export function PasswordForm() {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [state, setState] = useState<"input" | "sending" | "done">("input");

  useEffect(() => {
    // Behind the "#", so the key never shows up in server logs.
    setToken(location.hash.slice(1));
    history.replaceState(null, "", location.pathname);
  }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Read from the form: it may have been typed before React took over.
    const password = String(new FormData(event.currentTarget).get("password"));
    if (password.length < MIN_LENGTH) {
      setError(`Please use at least ${MIN_LENGTH} characters.`);
      return;
    }
    setState("sending");
    setError("");
    try {
      await api("POST", "/auth/password", { token, password });
      setState("done");
    } catch (failure) {
      setError(messageOf(failure));
      setState("input");
    }
  };

  if (state === "done") {
    return (
      <>
        <p className="text-muted-fg text-sm leading-relaxed" role="status">
          Your new password is saved. You can sign in now.
        </p>
        <SignInLink />
      </>
    );
  }
  if (token === "") {
    return (
      <>
        <p className="text-muted-fg text-sm leading-relaxed">
          This page only works with a personal link. Please open the complete
          link you received, or ask for a new one.
        </p>
        <SignInLink />
      </>
    );
  }
  return (
    <form className="flex flex-col gap-5" method="post" onSubmit={submit}>
      <Field
        hint={`At least ${MIN_LENGTH} characters. A short sentence is easy to remember.`}
        label="New password"
      >
        {(field) => (
          <PasswordInput
            {...field}
            autoComplete="new-password"
            autoFocus
            minLength={MIN_LENGTH}
            name="password"
            required
          />
        )}
      </Field>
      <FormError>{error}</FormError>
      <Button disabled={state === "sending" || token === null} type="submit">
        {state === "sending" ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}

const SignInLink = () => (
  <Link
    className="text-sm font-medium underline underline-offset-4"
    href="/admin/login"
  >
    Go to sign in
  </Link>
);
