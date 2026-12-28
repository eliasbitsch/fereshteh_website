"use client";

import { useEffect, useRef, useState } from "react";
import type { Level, Sheet } from "~/lib/sheet";
import { pickLevel } from "~/lib/sheet";
import { TileLayer } from "./tile-layer";
import { useVisibleRange } from "./use-visible-range";
import type { Zoom } from "./use-zoom";

interface SheetViewProps {
  page: React.RefObject<HTMLDivElement | null>;
  scroller: React.RefObject<HTMLDivElement | null>;
  sheet: Sheet;
  title: string;
  zoom: Zoom;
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
    ? sheet.levels[
        pickLevel(sheet, zoom.fitWidth * zoom.value * devicePixelRatio)
      ]
    : null;
  // The previous pictures stay below until the new ones are complete.
  const [levels, setLevels] = useState<Level[]>([]);
  if (wanted && levels.at(-1)?.id !== wanted.id) {
    setLevels([...levels.filter(({ id }) => id !== wanted.id), wanted]);
  }
  const removal = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(removal.current), []);

  const dropOthers = (complete: Level) => {
    clearTimeout(removal.current);
    removal.current = setTimeout(
      () =>
        setLevels((all) => (all.at(-1)?.id === complete.id ? [complete] : all)),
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
              backgroundImage: sheet.micro
                ? `url("${sheet.micro}")`
                : undefined,
            } as React.CSSProperties
          }
        >
          {sheet.preview ? <Preview src={sheet.preview} /> : null}
          {levels.map((level) => (
            <TileLayer
              key={level.id}
              level={level}
              onComplete={() => dropOthers(level)}
              range={range}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Fades the preview in as soon as it is there, before React has started. */
const SHOW_EARLY = `{const i=document.currentScript.previousElementSibling,s=()=>{i.dataset.shown=""};i.complete?s():i.addEventListener("load",s)}`;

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
    <>
      <img
        alt=""
        className="sheet-image size-full"
        data-shown={isLoaded || undefined}
        draggable={false}
        onLoad={() => setIsLoaded(true)}
        ref={image}
        src={src}
        suppressHydrationWarning
      />
      <script dangerouslySetInnerHTML={{ __html: SHOW_EARLY }} />
    </>
  );
}
