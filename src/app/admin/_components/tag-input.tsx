"use client";

import { useState } from "react";
import { Icons } from "~/components/icons";
import { Field, inputStyles } from "./field";

interface TagInputProps {
  label: string;
  hint: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  error?: string;
}

/** Words as chips. Enter, comma or leaving the field adds what was typed. */
export function TagInput({
  label,
  hint,
  tags,
  onChange,
  error,
}: TagInputProps) {
  const [text, setText] = useState("");

  const add = (value: string) => {
    const words = value
      .split(",")
      .map((word) => word.trim())
      .filter((word) => word && !tags.includes(word));
    if (words.length > 0) {
      onChange([...tags, ...new Set(words)]);
    }
    setText("");
  };

  return (
    <Field error={error} hint={hint} label={label}>
      {(control) => (
        <div>
          {tags.length > 0 ? (
            <ul className="mb-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <li
                  className="flex max-w-full items-center rounded-md border bg-secondary pl-2.5 text-secondary-fg text-sm"
                  key={tag}
                >
                  <span className="truncate">{tag}</span>
                  <button
                    aria-label={`Remove ${tag}`}
                    className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-fg outline-hidden hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
                    onClick={() => onChange(tags.filter((t) => t !== tag))}
                    type="button"
                  >
                    <Icons.X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <input
            {...control}
            className={inputStyles}
            enterKeyHint="done"
            onBlur={() => add(text)}
            onChange={(event) => {
              const { value } = event.target;
              if (value.includes(",")) {
                add(value);
              } else {
                setText(value);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add(text);
              } else if (event.key === "Backspace" && !text) {
                onChange(tags.slice(0, -1));
              }
            }}
            placeholder="Add a skill"
            value={text}
          />
        </div>
      )}
    </Field>
  );
}
