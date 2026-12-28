import type { LiveZoom } from "./use-zoom";

const WHEEL_IDLE_MS = 140;
/** A mouse wheel notch is 100; a trackpad pinch sends small values. */
const MAX_WHEEL_DELTA = 25;
const DRAG_THRESHOLD = 4;

interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/**
 * Zoom and pan input for the viewer: Ctrl + wheel, trackpad pinch, two fingers,
 * double click or tap, dragging with the mouse, and the keys + - 0.
 * Scrolling with one finger, wheel and keyboard stays with the browser.
 */
export function attachGestures(box: HTMLElement, zoom: LiveZoom): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const local = (x: number, y: number) => {
    const { left, top } = box.getBoundingClientRect();
    return { x: x - left, y: y - top };
  };

  // -- Ctrl + wheel, trackpad pinch (Chrome, Edge, Firefox) -------------------
  let idle: ReturnType<typeof setTimeout> | undefined;
  signal.addEventListener("abort", () => clearTimeout(idle));
  box.addEventListener(
    "wheel",
    (event) => {
      if (!(event.ctrlKey || event.metaKey)) {
        return;
      }
      event.preventDefault();
      const delta = Math.max(
        -MAX_WHEEL_DELTA,
        Math.min(MAX_WHEEL_DELTA, event.deltaY)
      );
      zoom.change(
        Math.exp(-delta * 0.01),
        local(event.clientX, event.clientY)
      );
      clearTimeout(idle);
      idle = setTimeout(zoom.finish, WHEEL_IDLE_MS);
    },
    { passive: false, signal }
  );

  // -- Trackpad pinch in Safari -----------------------------------------------
  let isPinching = false;
  let lastScale = 1;
  const onGesture = (event: Event) => {
    event.preventDefault();
    const { type, scale, clientX, clientY } = event as GestureEvent;
    if (isPinching) {
      return; // iOS sends these in addition to touch events
    }
    if (type === "gesturestart") {
      lastScale = 1;
    } else if (type === "gesturechange") {
      zoom.change(scale / lastScale, local(clientX, clientY));
      lastScale = scale;
    } else {
      zoom.finish();
    }
  };
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    box.addEventListener(type, onGesture, { passive: false, signal });
  }

  // -- Two fingers ------------------------------------------------------------
  let last = { distance: 1, x: 0, y: 0 };
  const read = ([a, b]: TouchList | Touch[]) => ({
    distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
    ...local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2),
  });
  box.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length === 2) {
        event.preventDefault();
        isPinching = true;
        last = read(event.touches);
      }
    },
    { passive: false, signal }
  );
  box.addEventListener(
    "touchmove",
    (event) => {
      if (!isPinching || event.touches.length !== 2) {
        return;
      }
      event.preventDefault();
      const now = read(event.touches);
      zoom.change(now.distance / last.distance, last, {
        x: now.x - last.x,
        y: now.y - last.y,
      });
      last = now;
    },
    { passive: false, signal }
  );
  const endPinch = (event: TouchEvent) => {
    if (isPinching && event.touches.length < 2) {
      isPinching = false;
      zoom.finish();
    }
  };
  box.addEventListener("touchend", endPinch, { signal });
  box.addEventListener("touchcancel", endPinch, { signal });

  // -- Double click / double tap ----------------------------------------------
  box.addEventListener(
    "dblclick",
    (event) => {
      event.preventDefault();
      zoom.toggle(local(event.clientX, event.clientY));
    },
    { signal }
  );

  // -- Dragging with the mouse ------------------------------------------------
  let drag: { x: number; y: number; left: number; top: number } | null = null;
  box.addEventListener(
    "pointerdown",
    (event) => {
      const isInside = event.target !== box || event.offsetX < box.clientWidth;
      if (event.pointerType === "mouse" && event.button === 0 && isInside) {
        const { scrollLeft: left, scrollTop: top } = box;
        drag = { x: event.clientX, y: event.clientY, left, top };
      }
    },
    { signal }
  );
  box.addEventListener(
    "pointermove",
    (event) => {
      if (!drag) {
        return;
      }
      const x = event.clientX - drag.x;
      const y = event.clientY - drag.y;
      const isDragging = box.hasPointerCapture(event.pointerId);
      if (!isDragging && Math.hypot(x, y) < DRAG_THRESHOLD) {
        return;
      }
      if (!isDragging) {
        box.setPointerCapture(event.pointerId);
        box.dataset.dragging = "";
      }
      box.scrollLeft = drag.left - x;
      box.scrollTop = drag.top - y;
    },
    { signal }
  );
  const endDrag = () => {
    drag = null;
    delete box.dataset.dragging;
  };
  box.addEventListener("pointerup", endDrag, { signal });
  box.addEventListener("pointercancel", endDrag, { signal });

  // -- Keys -------------------------------------------------------------------
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return; // browser zoom stays available
      }
      if (event.key === "+" || event.key === "=") {
        zoom.step(1);
      } else if (event.key === "-") {
        zoom.step(-1);
      } else if (event.key === "0") {
        zoom.reset();
      }
    },
    { signal }
  );

  return () => controller.abort();
}
