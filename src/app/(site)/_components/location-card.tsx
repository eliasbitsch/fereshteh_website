"use client";

import { useEffect, useRef } from "react";

const VIENNA: [number, number] = [48.2082, 16.3738];
const VIEW = { phi: 4.5, theta: 0.5 };

export function LocationCard({ title }: { title: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /** Rotation that was dragged and the one shown now, which follows softly. */
  const rotation = useRef({ target: 0, shown: 0 });
  const drag = useRef<number | null>(null);
  const redraw = useRef<() => void>(() => undefined);

  useEffect(() => {
    const element = canvas.current;
    if (!element) {
      return;
    }
    let stop: (() => void) | undefined;
    let isGone = false;
    // The globe is loaded only when it comes near the window.
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry?.isIntersecting) {
          return;
        }
        observer.disconnect();
        const { default: createGlobe } = await import("cobe");
        if (!isGone) {
          stop = start(createGlobe, element, rotation.current, redraw);
        }
      },
      { rootMargin: "300px" }
    );
    observer.observe(element);
    return () => {
      isGone = true;
      observer.disconnect();
      stop?.();
    };
  }, []);

  return (
    <div className="relative min-h-80 overflow-hidden rounded-xl border p-5 lg:p-6">
      {title}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-8 mx-auto aspect-square w-full max-w-97 px-2"
      >
        <canvas
          className="globe size-full cursor-grab touch-pan-y opacity-0 transition-opacity duration-500 active:cursor-grabbing"
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = e.clientX - rotation.current.target * 200;
          }}
          onPointerMove={(e) => {
            if (drag.current !== null) {
              rotation.current.target = (e.clientX - drag.current) / 200;
              redraw.current();
            }
          }}
          ref={canvas}
        />
      </div>
    </div>
  );
}

function start(
  createGlobe: typeof import("cobe").default,
  canvas: HTMLCanvasElement,
  rotation: { target: number; shown: number },
  redraw: React.RefObject<() => void>
) {
  const ratio = Math.min(2, devicePixelRatio);
  const size = () => canvas.offsetWidth * ratio;
  const globe = createGlobe(canvas, {
    ...VIEW,
    devicePixelRatio: ratio,
    width: size(),
    height: size(),
    dark: 1,
    diffuse: 2,
    mapSamples: 36_000,
    mapBrightness: 2,
    baseColor: [0.8, 0.8, 0.8],
    markerColor: [52 / 255, 199 / 255, 89 / 255],
    glowColor: [0.5, 0.5, 0.5],
    markers: [{ location: VIENNA, size: 0.08 }],
  });

  // Draws only while something moves, so the page is idle otherwise.
  let frame = 0;
  const tick = () => {
    const distance = rotation.target - rotation.shown;
    const isResting = Math.abs(distance) < 0.0005;
    rotation.shown = isResting
      ? rotation.target
      : rotation.shown + distance * 0.14;
    globe.update({ phi: VIEW.phi + rotation.shown });
    frame = isResting ? 0 : requestAnimationFrame(tick);
  };
  redraw.current = () => {
    frame ||= requestAnimationFrame(tick);
  };
  const resize = new ResizeObserver(() => {
    globe.update({ width: size(), height: size() });
  });
  resize.observe(canvas);
  canvas.style.opacity = "1";

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    globe.destroy();
  };
}
