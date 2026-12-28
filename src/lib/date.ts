const monthFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** Dates are stored as plain days, so the time zone must not shift the month. */
export const formatMonth = (day: string): string =>
  monthFormat.format(new Date(day));

export const formatRange = (start: string, end: string | null): string =>
  `${formatMonth(start)} - ${end ? formatMonth(end) : "Present"}`;
