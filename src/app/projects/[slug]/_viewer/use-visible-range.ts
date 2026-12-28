"use client";

import { useEffect, useState } from "react";

/** Fractions of the sheet height. */
export interface Range {
  /** In the window right now. */
  from: number;
  /** Including what is loaded ahead of scrolling. */
  loadFrom: number;
  loadTo: number;
  to: number;
}

/** Steps keep React quiet while scrolling: an update per 1/4 window is enough. */
const STEP = 4;
const AHEAD = 1.5;
const BEHIND = 0.75;

export function useVisibleRange(
  scroller: React.RefObject<HTMLElement | null>,
  page: React.RefObject<HTMLElement | null>,
  zoom: number
): Range | null {
  const [range, setRange] = useState<Range | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: zoom changes the size
  useEffect(() => {
    const view = scroller.current;
    const sheet = page.current;
    if (!(view && sheet)) {
      return;
    }
    let frame = 0;
    let previous = view.scrollTop;
    const update = () => {
      frame = 0;
      const visible = view.clientHeight;
      const height = sheet.offsetHeight;
      if (!(visible && height)) {
        return;
      }
      const step = visible / STEP;
      const isUp = view.scrollTop < previous;
      previous = view.scrollTop;
      const top = Math.floor((view.scrollTop - sheet.offsetTop) / step) * step;
      const bottom = top + visible + step;
      const above = visible * (isUp ? AHEAD : BEHIND);
      const below = visible * (isUp ? BEHIND : AHEAD);
      const next = {
        from: top / height,
        to: bottom / height,
        loadFrom: (top - above) / height,
        loadTo: (bottom + below) / height,
      };
      setRange((old) =>
        old && old.from === next.from && old.to === next.to ? old : next
      );
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    // Not right now: a zoom sets the scroll position just after this.
    schedule();
    view.addEventListener("scroll", schedule, { passive: true });
    const resize = new ResizeObserver(schedule);
    resize.observe(view);
    return () => {
      cancelAnimationFrame(frame);
      view.removeEventListener("scroll", schedule);
      resize.disconnect();
    };
  }, [scroller, page, zoom]);

  return range;
}
