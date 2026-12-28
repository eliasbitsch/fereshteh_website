interface UmamiTracker {
  track: (
    event: string,
    data?: Record<string, string | number | boolean>
  ) => void;
}

declare const umami: UmamiTracker | undefined;
