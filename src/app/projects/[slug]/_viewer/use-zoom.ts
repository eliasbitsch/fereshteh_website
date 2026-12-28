"use client";

import type { RefObject } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Rect } from "~/lib/sheet";
import { clamp, fitWidth, MIN_ZOOM, maxZoom, place } from "~/lib/sheet";
import { attachGestures } from "./gestures";

const STEP = 1.25;
const DURATION = 220;
/** How far a pinch may overshoot the limits before it springs back. */
const RUBBER = 0.25;

interface Point {
  x: number;
  y: number;
}

interface UseZoomOptions {
  page: RefObject<HTMLDivElement | null>;
  ratio: number;
  scroller: RefObject<HTMLDivElement | null>;
}

export interface Zoom {
  canZoomIn: boolean;
  canZoomOut: boolean;
  /** Width of the sheet at 100 %, null until the page is measured. */
  fitWidth: number | null;
  reset: () => void;
  value: number;
  zoomIn: () => void;
  zoomOut: () => void;
}

/** What the gestures use: changes that are visible but not final yet. */
export interface LiveZoom {
  /** Scales by `factor` around `anchor`, moved by `shift`. */
  change: (factor: number, anchor: Point, shift?: Point) => void;
  /** Settles within the limits and makes the zoom final. */
  finish: () => void;
  reset: () => void;
  step: (direction: 1 | -1) => void;
  /** Toggles between 100 % and a comfortable reading size. */
  toggle: (anchor: Point) => void;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Zoom of the sheet. While a gesture or animation runs, only a transform
 * changes; at the end the real width and scroll position take over in the same
 * frame, so the page stays sharp and scrolls natively.
 */
export function useZoom({ scroller, page, ratio }: UseZoomOptions): Zoom {
  const [value, setValue] = useState(1);
  const [view, setView] = useState<{ width: number; height: number } | null>(
    null
  );
  const committed = useRef(1);
  /** Rectangle on screen while it differs from the layout. */
  const live = useRef<Rect | null>(null);
  const animation = useRef(0);
  const lastHeight = useRef(1);

  const measure = useCallback(() => {
    const box = scroller.current as HTMLDivElement;
    return { width: box.clientWidth, height: box.clientHeight };
  }, [scroller]);

  /** Sheet as laid out, relative to the scroll area, without transform. */
  const layoutRect = useCallback((): Rect => {
    const box = scroller.current as HTMLDivElement;
    const sheet = page.current as HTMLDivElement;
    return {
      left: sheet.offsetLeft - box.scrollLeft,
      top: sheet.offsetTop - box.scrollTop,
      width: fitWidth(measure()) * committed.current,
    };
  }, [scroller, page, measure]);

  const show = useCallback(
    (rect: Rect) => {
      const base = layoutRect();
      live.current = rect;
      const x = rect.left - base.left;
      const y = rect.top - base.top;
      const scale = rect.width / base.width;
      (page.current as HTMLDivElement).style.transform =
        `translate(${x}px, ${y}px) scale(${scale})`;
    },
    [layoutRect, page]
  );

  const commit = useCallback(
    (zoom: number, scroll: { left: number; top: number }) => {
      const box = scroller.current;
      const sheet = page.current;
      if (!(box && sheet)) {
        return;
      }
      committed.current = zoom;
      live.current = null;
      flushSync(() => setValue(zoom));
      sheet.style.transform = "";
      box.scrollLeft = scroll.left;
      box.scrollTop = scroll.top;
    },
    [scroller, page]
  );

  /** Moves from what is on screen to `zoom`, keeping `anchor` in place. */
  const settle = useCallback(
    (zoom: number, anchor?: Point, duration = DURATION) => {
      cancelAnimationFrame(animation.current);
      const viewport = measure();
      const from = live.current ?? layoutRect();
      const at = anchor ?? { x: viewport.width / 2, y: viewport.height / 2 };
      const point = {
        x: (at.x - from.left) / from.width,
        y: (at.y - from.top) / (from.width * ratio),
      };
      const target = clamp(zoom, MIN_ZOOM, maxZoom(viewport));
      const to = place(viewport, ratio, target, point, at);
      const scroll = { left: to.scrollLeft, top: to.scrollTop };
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (isStill || duration === 0) {
        commit(target, scroll);
        return;
      }
      const start = performance.now();
      const frame = (now: number) => {
        const t = easeOut(clamp((now - start) / duration, 0, 1));
        if (t === 1) {
          commit(target, scroll);
          return;
        }
        const mix = (a: number, b: number) => a + (b - a) * t;
        show({
          left: mix(from.left, to.left),
          top: mix(from.top, to.top),
          width: mix(from.width, to.width),
        });
        animation.current = requestAnimationFrame(frame);
      };
      animation.current = requestAnimationFrame(frame);
    },
    [commit, layoutRect, measure, ratio, show]
  );

  /** Target of the running animation counts, so quick clicks add up. */
  const goal = useRef(1);
  const goTo = useCallback(
    (zoom: number, anchor?: Point) => {
      const target = clamp(zoom, MIN_ZOOM, maxZoom(measure()));
      goal.current = target;
      settle(target, anchor);
    },
    [measure, settle]
  );

  const controls = useMemo<LiveZoom>(
    () => ({
      change: (factor, anchor, shift = { x: 0, y: 0 }) => {
        cancelAnimationFrame(animation.current);
        const from = live.current ?? layoutRect();
        const viewport = measure();
        const fit = fitWidth(viewport);
        const min = MIN_ZOOM * (1 - RUBBER);
        const max = maxZoom(viewport) * (1 + RUBBER);
        const width = clamp((from.width * factor) / fit, min, max) * fit;
        const scale = width / from.width;
        show({
          left: anchor.x - (anchor.x - from.left) * scale + shift.x,
          top: anchor.y - (anchor.y - from.top) * scale + shift.y,
          width,
        });
      },
      finish: () => {
        if (live.current) {
          goTo(live.current.width / fitWidth(measure()));
        }
      },
      toggle: (anchor) => {
        const reading = Math.max(2, maxZoom(measure()) / 2);
        goTo(committed.current > 1.05 ? 1 : reading, anchor);
      },
      step: (direction) =>
        goTo(direction > 0 ? goal.current * STEP : goal.current / STEP),
      reset: () => goTo(1),
    }),
    [goTo, layoutRect, measure, show]
  );

  useEffect(() => {
    const box = scroller.current;
    if (!box) {
      return;
    }
    const detach = attachGestures(box, controls);
    let previous = 0;
    // A turned phone or resized window keeps the same spot in view.
    const resize = new ResizeObserver(() => {
      const next = measure();
      const sheet = page.current;
      if (previous && previous !== next.width && sheet) {
        const top = (box.scrollTop - sheet.offsetTop) / lastHeight.current;
        requestAnimationFrame(() => {
          box.scrollTop = sheet.offsetTop + top * sheet.offsetHeight;
          lastHeight.current = sheet.offsetHeight;
        });
      } else {
        lastHeight.current = sheet?.offsetHeight ?? 1;
      }
      previous = next.width;
      setView(next);
    });
    resize.observe(box);
    return () => {
      detach();
      resize.disconnect();
      cancelAnimationFrame(animation.current);
    };
  }, [scroller, page, controls, measure]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: follows every zoom
  useEffect(() => {
    lastHeight.current = page.current?.offsetHeight ?? 1;
  }, [value, page]);

  return {
    value,
    fitWidth: view ? fitWidth(view) : null,
    canZoomIn: !view || value < maxZoom(view) - 0.01,
    canZoomOut: value > MIN_ZOOM + 0.01,
    zoomIn: () => controls.step(1),
    zoomOut: () => controls.step(-1),
    reset: controls.reset,
  };
}
