"use client";

import { useEffect, useRef } from "react";

/**
 * Line beside the list; a coloured light follows the reading position. The line
 * is plain CSS, only the light is moved here (transform, no layout work).
 */
export function TracingBeam({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = root.current?.getBoundingClientRect();
      if (box && light.current) {
        const read = innerHeight * 0.4 - box.top;
        const y = Math.min(box.height, Math.max(0, read));
        light.current.style.transform = `translateY(${y}px)`;
        light.current.style.opacity = read > 0 ? "1" : "0";
      }
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div className="relative md:pl-12 lg:pl-16" ref={root}>
      <div
        aria-hidden="true"
        className="bg-border absolute inset-y-0 left-2 hidden w-px md:block"
      >
        <span className="bg-bg absolute top-3 -left-2 flex size-4 items-center justify-center rounded-full border shadow-sm">
          <span className="bg-success size-2 rounded-full" />
        </span>
        <div className="absolute inset-x-0 top-7 bottom-0 overflow-hidden">
          <div
            className="-mt-50 h-50 w-px bg-linear-to-b from-[#18ccfc]/0 via-[#6344f5] to-[#ae48ff] opacity-0 motion-reduce:hidden"
            ref={light}
          />
        </div>
      </div>
      {children}
    </div>
  );
}
