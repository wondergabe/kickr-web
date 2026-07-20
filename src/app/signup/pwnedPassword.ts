/*
 * Free, keyless breach check against HaveIBeenPwned's Pwned Passwords range API.
 * This is the free-plan substitute for Supabase's Pro-only "leaked password
 * protection": it rejects passwords known to appear in public breach corpora
 * (credential-stuffing lists), on top of the strength rules in `password.ts`.
 *
 * k-anonymity: only the first 5 hex chars of the password's SHA-1 hash ever leave
 * this server — never the password, and never the full hash. The API returns every
 * breached suffix sharing that prefix; we match locally.
 *
 * Fails OPEN: on any network error, timeout, or non-200, we treat the password as
 * not-pwned and let signup proceed. A third-party outage must never block a
 * legitimate user — the strength rules in `password.ts` are the hard gate.
 */

const HIBP_RANGE_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 2500;

export async function isPasswordPwned(password: string): Promise<boolean> {
  try {
    const hash = await sha1HexUpper(password);
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5); // remaining 35 hex chars, uppercase

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(`${HIBP_RANGE_URL}${prefix}`, {
        // Add-Padding returns extra count-0 decoy rows so a network observer can't
        // infer the real result-set size. We ignore any row with count 0 below.
        headers: { "Add-Padding": "true" },
        signal: controller.signal,
        cache: "no-store",
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return false;

    const body = await res.text();
    for (const line of body.split("\n")) {
      const [rowSuffix, countStr] = line.trim().split(":");
      if (rowSuffix?.toUpperCase() === suffix) {
        // count 0 == padding decoy, not a real hit.
        return Number(countStr) > 0;
      }
    }
    return false;
  } catch {
    // Network error / timeout / abort — fail open.
    return false;
  }
}

/** Uppercase hex SHA-1 via Web Crypto — available in both Node and Edge runtimes. */
async function sha1HexUpper(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}
