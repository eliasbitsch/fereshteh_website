"use client";

import { useEffect, useState } from "react";

/** Id of the section that is currently at the top of the window. */
export function useActiveSection(ids: readonly string[]): string {
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) {
            visible.add(target.id);
          } else {
            visible.delete(target.id);
          }
        }
        const last = ids.findLast((id) => visible.has(id));
        if (last) {
          setActive(last);
        }
      },
      { rootMargin: "0% 0% -70% 0%" }
    );
    for (const id of ids) {
      const element = document.querySelector(`#${id}`);
      if (element) {
        observer.observe(element);
      }
    }
    return () => observer.disconnect();
  }, [ids]);

  return active;
}
