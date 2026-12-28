"use client";

import { useEffect } from "react";

/** The browser asks before the page is closed while something is unfinished. */
export function useUnloadGuard(isActive: boolean): void {
  useEffect(() => {
    if (!isActive) {
      return;
    }
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [isActive]);
}
