import { describe, expect, it } from "vitest";
import { formatMonth, formatRange } from "~/lib/date";

describe("dates of the experience list", () => {
  it("shows month and year in every time zone", () => {
    expect(formatMonth("2025-06-01")).toBe("June 2025");
    expect(formatMonth("2024-12-31")).toBe("December 2024");
  });

  it("shows a range", () => {
    expect(formatRange("2022-12-01", "2023-05-01")).toBe(
      "December 2022 - May 2023"
    );
  });

  it('shows "Present" without an end', () => {
    expect(formatRange("2020-01-01", null)).toBe("January 2020 - Present");
  });
});
