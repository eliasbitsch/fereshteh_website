"use client";

import { useId } from "react";
import { Icons } from "~/components/icons";
import { cx } from "~/lib/cva";
import { type FieldPath, fields } from "../_lib/fields";
import { useTextEdits } from "../_lib/text-edits";

export const inputStyles =
  "block w-full min-w-0 rounded-md border border-input bg-bg px-3 py-2 text-base text-fg shadow-xs outline-hidden transition-[border-color,box-shadow] placeholder:text-muted-fg focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 aria-invalid:border-danger aria-invalid:ring-danger/20 sm:text-sm";

interface ControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

interface FieldProps {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  className?: string;
  children: (control: ControlProps) => React.ReactNode;
}

/** Label, control, help text and error, connected for screen readers. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error || hint;
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <label className="font-medium text-sm" htmlFor={id}>
        {label}
      </label>
      {children({
        id,
        "aria-describedby": note ? noteId : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {note ? (
        <p
          className={cx(
            "flex items-start gap-1.5 text-[0.8125rem] leading-snug",
            error ? "text-danger" : "text-muted-fg"
          )}
          id={noteId}
        >
          {error ? <Icons.Alert className="mt-px size-4 shrink-0" /> : null}
          {note}
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps
  extends Pick<React.ComponentProps<"input">, "type" | "autoComplete"> {
  path: FieldPath;
  hint?: React.ReactNode;
  isLong?: boolean;
  className?: string;
}

/** Field for a text of the website; saved with the "Save changes" button. */
export function TextField({
  path,
  hint,
  isLong,
  className,
  ...props
}: TextFieldProps) {
  const { value, change, errors } = useTextEdits();
  const shared = {
    "data-field": path,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => change(path, event.target.value),
    value: value(path),
  };
  return (
    <Field
      className={className}
      error={errors[path]}
      hint={hint}
      label={fields[path].label}
    >
      {(control) =>
        isLong ? (
          <textarea
            {...control}
            {...shared}
            className={cx(inputStyles, "field-sizing-content min-h-28 leading-relaxed")}
            rows={5}
          />
        ) : (
          <input {...control} {...shared} {...props} className={inputStyles} />
        )
      }
    </Field>
  );
}
