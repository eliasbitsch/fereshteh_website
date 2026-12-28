"use client";

import { useId } from "react";

interface SwitchProps {
  label: string;
  hint: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}

/** Takes effect at once, unlike the text fields. */
export function Switch({ label, hint, isOn, onChange }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <label className="cursor-pointer" htmlFor={id}>
        <span className="block font-medium text-sm">{label}</span>
        <span
          className="mt-0.5 block text-[0.8125rem] text-muted-fg leading-snug"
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
        role="switch"
        type="checkbox"
      />
    </div>
  );
}
