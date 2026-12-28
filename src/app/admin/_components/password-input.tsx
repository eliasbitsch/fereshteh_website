"use client";

import { useState } from "react";
import { Icons } from "~/components/icons";
import { cx } from "~/lib/cva";
import { inputStyles } from "./field";

export function PasswordInput(props: React.ComponentProps<"input">) {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <span className="relative block">
      <input
        {...props}
        className={cx(inputStyles, "pr-11")}
        type={isVisible ? "text" : "password"}
      />
      <button
        aria-label={isVisible ? "Hide password" : "Show password"}
        aria-pressed={isVisible}
        className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-md text-muted-fg outline-hidden hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
        onClick={() => setIsVisible(!isVisible)}
        type="button"
      >
        {isVisible ? (
          <Icons.EyeOff className="size-4.5" />
        ) : (
          <Icons.Eye className="size-4.5" />
        )}
      </button>
    </span>
  );
}
