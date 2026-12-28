"use client";

import { useId } from "react";
import { cx } from "~/lib/cva";
import { inputStyles } from "./field";

interface MonthFieldProps {
  error?: string;
  label: string;
  onChange: (value: string) => void;
  /** YYYY-MM-DD */
  value: string;
}

const months = Array.from({ length: 12 }, (_, index) =>
  new Date(Date.UTC(2000, index)).toLocaleDateString("en-US", {
    month: "long",
    timeZone: "UTC",
  })
);
const FIRST_YEAR = 1970;

/** Two lists: the month picker of the browser is missing in Safari and Firefox. */
export function MonthField({ label, value, onChange, error }: MonthFieldProps) {
  const id = useId();
  const [year, month] = value.split("-");
  const newest = Math.max(new Date().getFullYear() + 1, Number(year));
  const years = Array.from({ length: newest - FIRST_YEAR + 1 }, (_, i) =>
    String(newest - i)
  );
  const shared = {
    "aria-describedby": error ? `${id}-error` : undefined,
    "aria-invalid": error ? true : undefined,
    className: cx(
      inputStyles,
      "h-[2.375rem] cursor-pointer max-sm:h-[2.625rem]"
    ),
  } as const;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-[3fr_2fr] gap-2">
        <select
          {...shared}
          aria-label={`${label} month`}
          onChange={(e) => onChange(`${year}-${e.target.value}-01`)}
          value={month}
        >
          {months.map((name, index) => (
            <option key={name} value={String(index + 1).padStart(2, "0")}>
              {name}
            </option>
          ))}
        </select>
        <select
          {...shared}
          aria-label={`${label} year`}
          onChange={(e) => onChange(`${e.target.value}-${month}-01`)}
          value={year}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      {error ? (
        <p className="text-danger mt-1.5 text-[0.8125rem]" id={`${id}-error`}>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
