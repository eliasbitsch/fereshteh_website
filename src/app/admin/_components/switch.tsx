"use client";

import { useId } from "react";

interface SwitchProps {
  hint: string;
  isOn: boolean;
  label: string;
  onChange: (isOn: boolean) => void;
}

/** Takes effect at once, unlike the text fields. */
export function Switch({ label, hint, isOn, onChange }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <label className="cursor-pointer" htmlFor={id}>
        <span className="block text-sm font-medium">{label}</span>
        <span
          className="text-muted-fg mt-0.5 block text-[0.8125rem] leading-snug"
          id={`${id}-hint`}
        >
          {hint}
        </span>
      </label>
      <input
        aria-describedby={`${id}-hint`}
        checked={isOn}
        className="switch"
        id={id}
        onChange={(event) => onChange(event.target.checked)}
        // biome-ignore lint/a11y/useAriaPropsForRole: "checked" says it already
        role="switch"
        type="checkbox"
      />
    </div>
  );
}
