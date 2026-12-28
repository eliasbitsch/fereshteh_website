import type { VariantProps } from "class-variance-authority";
import { cva as createVariants } from "class-variance-authority";
import { twMerge } from "tailwind-merge";

type ClassValue = string | false | null | undefined;

/** Joins class names. */
export const cx = (...values: ClassValue[]): string =>
  values.filter(Boolean).join(" ");

/** Joins class names; later Tailwind classes win over earlier ones. */
export const cn = (...values: ClassValue[]): string => twMerge(cx(...values));

export { createVariants as cva, type VariantProps };
