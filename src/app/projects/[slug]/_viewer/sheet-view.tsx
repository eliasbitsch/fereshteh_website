"use client";

import { useEffect, useRef, useState } from "react";
import { pickLevel, type Sheet } from "~/lib/sheet";
import { TileLayer } from "./tile-layer";
import type { Zoom } from "./use-zoom";
import { useVisibleRange } from "./use-visible-range";

interface SheetViewProps {
  sheet: Sheet;
  title: string;
  zoom: Zoom;
  scroller: React.RefObject<HTMLDivElement | null>;
  page: React.RefObject<HTMLDivElement | null>;
}

/** Time for the soft change to finish before the layer below is removed. */
const FADE_MS = 300;

export function SheetView({
  sheet,
  title,
  zoom,
  scroller,
  page,
}: SheetViewProps) {
  const range = useVisibleRange(scroller, page, zoom.value);
  const wanted = zoom.fitWidth
    ? pickLevel(sheet, zoom.fitWidth * zoom.value * devicePixelRatio)
    : null;
  // The previous resolution stays below until the new one is complete.
  const [levels, setLevels] = useState<number[]>([]);
  if (wanted !== null && levels.at(-1) !== wanted) {
    setLevels([...levels.filter((level) => level !== wanted), wanted]);
  }
  const removal = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(removal.current), []);

  const dropOthers = (complete: number) => {
    clearTimeout(removal.current);
    removal.current = setTimeout(
      () => setLevels((all) => (all.at(-1) === complete ? [complete] : all)),
      FADE_MS
    );
  };

  return (
    <div
      aria-label={`${title}, zoomable pages`}
      className="viewer-scroll"
      data-pannable={zoom.value > 1 || undefined}
      data-viewer-scroll
      ref={scroller}
      role="region"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: scrolls with the keyboard
      tabIndex={0}
    >
      <div className="sheet-frame">
      <div
        aria-label={title}
        className="sheet"
        ref={page}
        role="img"
        style={
          {
            "--zoom": zoom.value,
            aspectRatio: `1 / ${sheet.ratio}`,
            backgroundImage: sheet.micro ? `url("${sheet.micro}")` : undefined,
          } as React.CSSProperties
        }
      >
        {sheet.preview ? <Preview src={sheet.preview} /> : null}
        {levels.map((level) => (
          <TileLayer
            key={level}
            level={sheet.levels[level]}
            onComplete={() => dropOthers(level)}
            range={range}
          />
        ))}
      </div>
      </div>
    </div>
  );
}

function Preview({ src }: { src: string }) {
  const image = useRef<HTMLImageElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    // It may have finished before React took over the page.
    if (image.current?.complete) {
      setIsLoaded(true);
    }
  }, []);
  return (
    <img
      alt=""
      className="sheet-image size-full"
      data-shown={isLoaded || undefined}
      draggable={false}
      onLoad={() => setIsLoaded(true)}
      ref={image}
      src={src}
    />
  );
}
