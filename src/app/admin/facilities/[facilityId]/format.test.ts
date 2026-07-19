import { describe, expect, it } from "vitest";
import {
  dayKey,
  formatDayHeading,
  formatMoney,
  formatTimeRange,
} from "./format";

// Newer ICU builds put a narrow no-break space (U+202F) before AM/PM;
// normalize so the assertions don't depend on the ICU version running them.
const plain = (s: string) => s.replace(/\u202f/g, " ");

describe("formatMoney", () => {
  it("drops cents on whole amounts", () => {
    expect(formatMoney(40)).toBe("$40");
  });

  it("keeps cents otherwise", () => {
    expect(formatMoney(42.5)).toBe("$42.50");
  });
});

describe("dayKey / formatDayHeading", () => {
  // 2026-07-20T02:00Z is July 19th evening in New York — the facility-local
  // date must win over the UTC date.
  const iso = "2026-07-20T02:00:00Z";

  it("groups by the facility-local date", () => {
    expect(dayKey(iso, "America/New_York")).toBe("2026-07-19");
    expect(dayKey(iso, "UTC")).toBe("2026-07-20");
  });

  it("renders the facility-local day heading", () => {
    expect(formatDayHeading(iso, "America/New_York")).toBe("Sunday, July 19");
  });

  it("survives an invalid timezone instead of throwing", () => {
    expect(() => dayKey(iso, "Not/AZone")).not.toThrow();
  });
});

describe("formatTimeRange", () => {
  it("collapses a shared AM/PM onto the end time", () => {
    const s = formatTimeRange(
      "2026-07-20T22:00:00Z",
      "2026-07-20T23:30:00Z",
      "America/New_York",
    );
    expect(plain(s)).toBe("6:00 – 7:30 PM");
  });

  it("keeps both periods when the range crosses noon", () => {
    const s = formatTimeRange(
      "2026-07-20T15:00:00Z",
      "2026-07-20T17:00:00Z",
      "America/New_York",
    );
    expect(plain(s)).toBe("11:00 AM – 1:00 PM");
  });
});
