"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { api, messageOf } from "../_lib/api";
import { Field, inputStyles } from "./field";
import { FormError } from "./form-error";
import { PasswordInput } from "./password-input";

export function SignInForm({ onSignedIn }: { onSignedIn: () => void }) {
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { email, password } = Object.fromEntries(
      new FormData(event.currentTarget)
    );
    setIsBusy(true);
    setError("");
    try {
      await api("POST", "/auth/login", { email, password });
      onSignedIn();
    } catch (failure) {
      setError(messageOf(failure));
      setIsBusy(false);
    }
  };

  return (
    <form className="flex flex-col gap-5" method="post" onSubmit={submit}>
      <Field label="E-mail address">
        {(field) => (
          <input
            {...field}
            autoCapitalize="none"
            autoComplete="username"
            autoFocus
            className={inputStyles}
            data-autofocus
            name="email"
            required
            spellCheck={false}
            type="email"
          />
        )}
      </Field>
      <Field label="Password">
        {(field) => (
          <PasswordInput
            {...field}
            autoComplete="current-password"
            name="password"
            required
          />
        )}
      </Field>
      <FormError>{error}</FormError>
      <Button disabled={isBusy} type="submit">
        {isBusy ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-muted-fg text-sm leading-relaxed">
        Forgot your password? Ask the person who looks after this website for a
        new personal link.
      </p>
    </form>
  );
}
