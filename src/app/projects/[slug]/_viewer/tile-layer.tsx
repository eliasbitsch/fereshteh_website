"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Level, Tile } from "~/lib/sheet";
import type { Range } from "./use-visible-range";

interface TileLayerProps {
  level: Level;
  /** Everything in the window is shown at this resolution. */
  onComplete: () => void;
  range: Range | null;
}

/** After this time finished tiles appear even if others are still loading. */
const PATIENCE_MS = 1200;
const RETRIES = 3;

const percent = (value: number) => `${value * 100}%`;

/**
 * Tiles of one resolution. They do not pop up one by one: what is in the window
 * waits for its neighbours and then fades in together over the preview.
 */
export function TileLayer({ level, range, onComplete }: TileLayerProps) {
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());

  const visible = useMemo(
    () => (range ? level.tiles(range.from, range.to) : []),
    [level, range]
  );
  // Loading ahead starts after the first window, which gets the whole line.
  const isStarted = shown.size > 0;
  const mounted = useMemo(
    () =>
      range && isStarted ? level.tiles(range.loadFrom, range.loadTo) : visible,
    [level, range, isStarted, visible]
  );

  const markLoaded = useCallback(
    (src: string) => setLoaded((old) => new Set(old).add(src)),
    []
  );

  const waitingSince = useRef<number | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: onComplete is a plain callback
  useEffect(() => {
    if (visible.length === 0) {
      return;
    }
    const showLoaded = () =>
      setShown((old) => {
        const next = mounted.filter((t) => loaded.has(t.src)).map((t) => t.src);
        const isSame =
          next.length === old.size && next.every((src) => old.has(src));
        return isSame ? old : new Set(next);
      });
    if (visible.every((tile) => loaded.has(tile.src))) {
      waitingSince.current = null;
      showLoaded();
      onComplete();
      return;
    }
    // Tiles outside the window can appear at once, nobody sees them.
    const inWindow = new Set(visible.map((t) => t.src));
    setShown((old) => {
      const extra = mounted.filter(
        (t) => loaded.has(t.src) && !(inWindow.has(t.src) || old.has(t.src))
      );
      return extra.length > 0
        ? new Set([...old, ...extra.map((t) => t.src)])
        : old;
    });
    waitingSince.current ??= performance.now();
    const waited = performance.now() - waitingSince.current;
    const timer = setTimeout(showLoaded, Math.max(0, PATIENCE_MS - waited));
    return () => clearTimeout(timer);
  }, [visible, mounted, loaded]);

  return mounted.map((tile) => (
    <TileImage
      isShown={shown.has(tile.src)}
      key={tile.src}
      onLoaded={markLoaded}
      tile={tile}
    />
  ));
}

interface TileImageProps {
  isShown: boolean;
  onLoaded: (src: string) => void;
  tile: Tile;
}

function TileImage({ tile, isShown, onLoaded }: TileImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [isWaiting, setIsWaiting] = useState(false);

  useEffect(() => {
    if (!isWaiting) {
      return;
    }
    const timer = setTimeout(
      () => {
        setIsWaiting(false);
        setAttempt((n) => n + 1);
      },
      1000 * 2 ** attempt
    );
    return () => clearTimeout(timer);
  }, [isWaiting, attempt]);

  return (
    <img
      alt=""
      className="sheet-image"
      data-shown={isShown || undefined}
      decoding="async"
      draggable={false}
      // A new key makes the browser ask again after a failed request.
      key={attempt}
      onError={() => setIsWaiting(attempt < RETRIES)}
      onLoad={async (event) => {
        // Decoded before it is shown, so the change never stutters.
        await event.currentTarget.decode().catch(() => undefined);
        onLoaded(tile.src);
      }}
      src={tile.src}
      style={{
        left: percent(tile.left),
        top: percent(tile.top),
        width: percent(tile.width),
        height: `calc(${percent(tile.height)} + 0.5px)`,
      }}
    />
  );
}
