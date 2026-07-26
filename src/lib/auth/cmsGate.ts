/**
 * Layer 1 of the CMS's three-layer gate — an edge passphrase in front of the
 * whole CMS host, implementing Appendix A of
 * `docs/superpowers/specs/2026-07-26-cms-operator-isolation-design.md`.
 *
 * Appendix A is the fallback for Vercel's Password Protection, which is a Pro
 * feature and so unavailable on this account's Hobby plan. Behind it sit Layer
 * 2 (the Supabase operator session) and Layer 3 (`is_cms_operator()` in the
 * database). This layer is ONE shared passphrase plus a signed cookie — a
 * well-understood primitive, adequate precisely because there is exactly one
 * user. It is not an authentication system and must not grow into one: no
 * accounts, no reset flow, no roles. Rotation is done by changing the env vars.
 *
 * Runs in the proxy (Edge runtime), so it uses Web Crypto only — no `node:`
 * imports, which would not resolve there.
 */

/** Sliding session length. Spec: 7 days. */
export const GATE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const CMS_GATE_COOKIE = "cms_gate";

/** The form field the gate's own POST carries. Namespaced so it can never
 *  collide with a field in the CMS app behind it. */
export const CMS_GATE_FIELD = "__cms_gate";

export type GateConfig = { passphrase: string; secret: string };

/**
 * Both env vars, or nothing. Blank counts as unset: a Vercel variable that has
 * been cleared but not deleted arrives as `""`, and reading that as "configured"
 * would leave the gate comparing against an empty passphrase.
 *
 * Takes the env as an argument rather than reading `process.env` directly so it
 * is testable, and so the caller decides what happens when it returns null —
 * this module never decides policy.
 */
export function gateConfig(env: Record<string, string | undefined>): GateConfig | null {
  const passphrase = (env.CMS_GATE_PASSPHRASE ?? "").trim();
  const secret = (env.CMS_GATE_SECRET ?? "").trim();
  if (!passphrase || !secret) return null;
  return { passphrase, secret };
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Constant-time equality for two strings KNOWN to be the same length — always
 * true here, because every caller passes hex digests. Do not reuse this on
 * attacker-influenced strings of differing length: the loop length would leak.
 */
function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Compare a submitted passphrase against the configured one in constant time.
 *
 * Both sides are HMAC'd first and the digests compared, rather than comparing
 * the raw strings. That is deliberate: digests are always 64 hex characters, so
 * the comparison cannot leak the passphrase's length or how many leading
 * characters were correct. A byte loop over the raw values would leak both.
 */
export async function checkPassphrase(
  submitted: string,
  expected: string,
  secret: string,
): Promise<boolean> {
  const [a, b] = await Promise.all([
    hmacHex(secret, submitted),
    hmacHex(secret, expected),
  ]);
  return constantTimeEqualHex(a, b);
}

/**
 * `<expiry>.<hmac>` — the expiry is the signed payload, so it cannot be pushed
 * out without invalidating the signature.
 */
export async function issueGateCookie(secret: string, nowMs: number): Promise<string> {
  const expiry = nowMs + GATE_TTL_MS;
  return `${expiry}.${await hmacHex(secret, String(expiry))}`;
}

/** Signature valid AND not past its expiry. Anything malformed is false, never a throw. */
export async function verifyGateCookie(
  value: string | undefined | null,
  secret: string,
  nowMs: number,
): Promise<boolean> {
  if (!value) return false;
  const dot = value.indexOf(".");
  if (dot <= 0 || dot === value.length - 1) return false;

  const expiryRaw = value.slice(0, dot);
  const signature = value.slice(dot + 1);
  // Number("") is 0 and Number(" 1") is 1 — neither should count as an expiry.
  if (!/^\d+$/.test(expiryRaw)) return false;

  const expiry = Number(expiryRaw);
  if (!Number.isSafeInteger(expiry) || expiry <= nowMs) return false;

  return constantTimeEqualHex(signature, await hmacHex(secret, expiryRaw));
}
