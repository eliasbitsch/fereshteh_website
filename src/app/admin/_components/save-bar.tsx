"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/cva";
import type { FieldPath } from "../_lib/fields";
import { fields } from "../_lib/fields";
import { useTextEdits } from "../_lib/text-edits";

interface SaveBarProps {
  /** Shows a field that needs attention. */
  onShowField: (path: FieldPath) => void;
}

/** Appears as soon as a text differs from the website. */
export function SaveBar({ onShowField }: SaveBarProps) {
  const edits = useTextEdits();
  const { count, isSaving, failure, conflicts } = edits;

  const save = async () => {
    const invalid = await edits.save();
    if (invalid) {
      onShowField(invalid);
    }
  };
  const latestSave = useRef(save);
  latestSave.current = save;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "s") {
        event.preventDefault();
        latestSave.current();
      }
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, []);

  if (count === 0) {
    return null;
  }
  if (conflicts.length > 0) {
    const names = conflicts.map((path) => `“${fields[path].label}”`).join(", ");
    return (
      <div className="save-bar" role="alert">
        <p className="min-w-0 flex-1 basis-60 text-sm">
          {names} was also changed in another window. Which text should stay?
        </p>
        <Button onClick={edits.useOther} variant="outline">
          Use the other one
        </Button>
        <Button onClick={edits.keepMine}>Keep mine</Button>
      </div>
    );
  }
  return (
    <div className="save-bar">
      <p
        className={cn(
          "min-w-0 flex-1 text-sm",
          failure ? "basis-full sm:basis-40" : "basis-auto"
        )}
        role="status"
      >
        {failure ? (
          <span className="text-danger flex items-start gap-2">
            <Icons.Alert className="mt-0.5 size-4 shrink-0" />
            <span>{failure.replace(/\.$/, "")}. Your text is kept.</span>
          </span>
        ) : (
          `${count} unsaved ${count === 1 ? "change" : "changes"}`
        )}
      </p>
      <Button
        disabled={isSaving}
        onClick={() => {
          const undo = edits.discard();
          toast("Changes discarded", {
            action: { label: "Undo", onClick: undo },
            duration: 10_000,
          });
        }}
        variant="ghost"
      >
        Discard
      </Button>
      <Button className="min-w-32" disabled={isSaving} onClick={save}>
        {isSaving ? "Saving…" : failure ? "Try again" : "Save changes"}
      </Button>
    </div>
  );
}
