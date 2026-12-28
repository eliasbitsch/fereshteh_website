"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";
import { onSignedOut } from "../_lib/api";
import { SignInForm } from "./sign-in-form";

/** Signing in again without leaving the page, so nothing typed is lost. */
export function SignedOutDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [isDone, setIsDone] = useState(false);
  useEffect(
    () =>
      onSignedOut(() => {
        setIsDone(false);
        setIsOpen(true);
      }),
    []
  );
  if (!isOpen) {
    return null;
  }
  return (
    <Modal
      footer={(close) => (
        <Button onClick={close} variant="ghost">
          Not now
        </Button>
      )}
      isDone={isDone}
      onClosed={() => setIsOpen(false)}
      title="Please sign in again"
      width="26rem"
    >
      <p className="text-muted-fg mb-5 text-sm leading-relaxed">
        You were signed out after a while. Your changes are still here; sign in
        and save them again.
      </p>
      <SignInForm
        onSignedIn={() => {
          setIsDone(true);
          toast.success("Signed in. You can save again now.");
        }}
      />
    </Modal>
  );
}
