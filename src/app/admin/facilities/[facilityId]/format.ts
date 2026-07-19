/*
 * Display formatting for the facility dashboard. All slot times render in the
 * facility's own timezone (facilities.timezone), not the server's or the
 * viewer's — a manager thinks in venue-local time.
 */

/** "$40" for whole amounts, "$42.50" otherwise. */
export function formatMoney(amount: number): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function safeTimeZone(timeZone: string): string | undefined {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
    return timeZone;
  } catch {
    // An invalid IANA name would throw on every format call — fall back to
    // the server zone rather than blanking the whole page.
    return undefined;
  }
}

/** Stable per-day key ("2026-07-20") in the facility's timezone, for grouping. */
export function dayKey(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/** "Monday, July 20" in the facility's timezone. */
export function formatDayHeading(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone(timeZone),
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(iso));
}

/** "6:00 - 7:30 PM" (or "11:00 AM - 1:00 PM" across noon) in the facility's timezone. */
export function formatTimeRange(
  startIso: string,
  endIso: string,
  timeZone: string,
): string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone(timeZone),
    hour: "numeric",
    minute: "2-digit",
  });
  const start = fmt.format(new Date(startIso));
  const end = fmt.format(new Date(endIso));
  // Intl may separate AM/PM with a narrow no-break space; \s covers it.
  // Drop a redundant AM/PM on the start when both ends share it.
  const period = /\s(AM|PM)$/.exec(start)?.[1];
  const startShort =
    period && end.endsWith(period) ? start.replace(/\s(AM|PM)$/, "") : start;
  return `${startShort} – ${end}`;
}
