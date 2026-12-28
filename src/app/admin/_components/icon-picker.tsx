"use client";

import { useId, useState } from "react";
import { skillIcons } from "~/config/skill-icons";
import { inputStyles } from "./field";

interface IconPickerProps {
  /** Key of the chosen icon; null while an own icon is used. */
  value: string | null;
  onChange: (key: string) => void;
}

export function IconPicker({ value, onChange }: IconPickerProps) {
  const [search, setSearch] = useState("");
  const name = useId();
  const query = search.trim().toLowerCase();
  const found = skillIcons.filter(
    ({ name: label, key, keywords }) =>
      !query ||
      [label, key, ...keywords].some((word) =>
        word.toLowerCase().includes(query)
      )
  );
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 font-medium text-sm">Icon</legend>
      <input
        aria-label="Search icons"
        className={inputStyles}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        placeholder="Search icons"
        type="search"
        value={search}
      />
      {found.length > 0 ? (
        <div className="mt-2 grid max-h-44 grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1 overflow-y-auto overscroll-contain rounded-md border p-1.5">
          {found.map(({ key, name: label, Icon }) => (
            <label
              className="flex h-11 cursor-pointer items-center justify-center rounded-md border border-transparent hover:bg-accent has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-2 has-focus-visible:ring-primary"
              key={key}
              title={label}
            >
              <input
                aria-label={label}
                checked={value === key}
                className="sr-only"
                name={name}
                onChange={() => onChange(key)}
                type="radio"
              />
              <Icon className="size-6" />
            </label>
          ))}
        </div>
      ) : (
        <p className="mt-2 rounded-md border p-4 text-center text-muted-fg text-sm">
          No icon for “{search}”. You can add your own below.
        </p>
      )}
    </fieldset>
  );
}
