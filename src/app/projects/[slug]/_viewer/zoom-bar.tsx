"use client";

import { useEffect, useState } from "react";
import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import { cx } from "~/lib/cva";
import type { Zoom } from "./use-zoom";

interface ZoomBarProps {
  scroller: React.RefObject<HTMLDivElement | null>;
  zoom: Zoom;
}

/** In the header on large screens, within thumb reach on phones. */
export function ZoomBar({ zoom, scroller }: ZoomBarProps) {
  const isScrolled = useIsScrolled(scroller);
  const percent = Math.round(zoom.value * 100);
  const toTop = (className: string) => (
    <Button
      aria-label="Back to top"
      className={className}
      onClick={() => scroller.current?.scrollTo({ top: 0, behavior: "smooth" })}
      size="icon"
      variant="ghost"
    >
      <Icons.ArrowUp className="size-4.5" />
    </Button>
  );
  return (
    <>
      {toTop(cx("max-sm:hidden", !isScrolled && "invisible"))}
      <div className="zoom-bar">
        {isScrolled ? toTop("sm:hidden") : null}
        <Button
          aria-label="Zoom out"
          disabled={!zoom.canZoomOut}
          onClick={zoom.zoomOut}
          size="icon"
          variant="ghost"
        >
          <Icons.Minus className="size-4.5" />
        </Button>
        <Button
          aria-label={`Zoom ${percent} %, reset to 100 %`}
          className="min-w-14 px-1 font-normal tabular-nums"
          onClick={zoom.reset}
          title="Reset zoom (0)"
          variant="ghost"
        >
          {percent}%
        </Button>
        <Button
          aria-label="Zoom in"
          disabled={!zoom.canZoomIn}
          onClick={zoom.zoomIn}
          size="icon"
          variant="ghost"
        >
          <Icons.Plus className="size-4.5" />
        </Button>
      </div>
    </>
  );
}

function useIsScrolled(scroller: ZoomBarProps["scroller"]) {
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const element = scroller.current;
    const update = () =>
      setIsScrolled((element?.scrollTop ?? 0) > innerHeight / 2);
    element?.addEventListener("scroll", update, { passive: true });
    return () => element?.removeEventListener("scroll", update);
  }, [scroller]);
  return isScrolled;
}
