type Data = Record<string, string | number | boolean>;

interface Umami {
  track: (event: string, data?: Data) => void;
}

/** Counts an event. Does nothing if the tracker is blocked or not loaded. */
export function track(event: string, data?: Data): void {
  try {
    (globalThis as { umami?: Umami }).umami?.track(event, data);
  } catch {
    // statistics must never get in the way
  }
}
