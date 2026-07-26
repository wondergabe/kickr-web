/**
 * Pure routing helpers for the /admin auth boundary (spec A1).
 *
 * No Supabase, no I/O — just the decision of "is this a protected admin path,
 * and where do we send an unauthenticated visitor." Kept pure so it's trivially
 * testable without a network or a database.
 */

import { isCmsPath } from "@/lib/routing/hosts";

export const LOGIN_PATH = "/login";
export const RETURN_TO_PARAM = "returnTo";

/** True for `/admin` and everything nested under it — and nothing else. */
export function isProtectedAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

/**
 * The `/login` URL an unauthenticated visitor is sent to, preserving where they
 * were headed via `?returnTo=` so login can bounce them back.
 */
export function loginRedirectUrl(pathname: string, base: URL): URL {
  const url = new URL(LOGIN_PATH, base);
  url.searchParams.set(RETURN_TO_PARAM, pathname);
  return url;
}

/** Where to land after a successful login. */
export const DEFAULT_POST_LOGIN_PATH = "/admin";

/**
 * True when `value` contains any ASCII control character or space — character
 * code 0 through 32 inclusive (NUL through space), plus DEL (127). Written as
 * a char-code scan rather than a regex escape so the control-character range
 * can't be mis-rendered.
 */
function hasControlOrSpace(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 32 || code === 127) return true;
  }
  return false;
}

/**
 * True when `value` contains a `..` path segment, once percent-encoding is
 * undone — e.g. `/cms/../../evil.com` or the percent-encoded
 * `/cms/%2e%2e/%2e%2e/evil.com`. A malformed percent-escape decodes to
 * neither a safe nor an unsafe string, so it's rejected outright rather than
 * risking a bypass.
 */
function hasDotSegment(value: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return true;
  }
  return decoded.split("/").some((segment) => segment === "..");
}

/**
 * True for a same-site absolute path — anything else (a full URL, a
 * protocol-relative `//host`, a backslash variant of either, a value
 * containing a control character, or nothing) is unsafe to redirect to.
 * Shared by every `safe*ReturnTo` variant so the open-redirect check lives in
 * one place.
 *
 * Rejects a leading `//` or `/\` (and any `\` anywhere): the WHATWG URL parser
 * treats `\` as `/` for special schemes, so `new URL("/\\evil.com", base)`
 * resolves to `https://evil.com/` — a backslash-flavored protocol-relative
 * open redirect that a plain `//` check misses. A `\` has no legitimate use in
 * an internal path here, so it's rejected unconditionally rather than only at
 * the front.
 *
 * Rejects any ASCII control character or space (see `hasControlOrSpace`):
 * the WHATWG URL parser strips tab, newline, and carriage return from a path
 * *after* this check would otherwise run, so `"/\t/evil.com"` — which looks
 * like a same-site single-segment path here — resolves post-parse to
 * `"//evil.com"`, a protocol-relative open redirect smuggled past the `//`
 * check above. Space and the other control characters have no legitimate use
 * in an internal path either, so the whole range is rejected in one clause.
 *
 * Rejects a `..` path segment (see `hasDotSegment`): same-origin so not an
 * open redirect by itself, but `safeCmsReturnTo` layers a same-zone check on
 * top of this, and a value like `/cms/../../evil.com` would pass the zone
 * check here only to normalize to `/evil.com` once the browser resolves it.
 *
 * Rejects a percent-encoded slash or backslash ANYWHERE in the value, which
 * came from the parallel hardening on `main` (1931c40). The checks above
 * already reject the literal characters, and `hasDotSegment` decodes before
 * looking for `..` — but nothing else rejects an encoded separator that
 * decodes to neither `//` at the start nor a `..` segment. Kept as its own
 * clause rather than folded into the decode, because the point is that an
 * internal path we generate never needs an encoded separator at all.
 */
function isSafeInternalPath(value: string | null | undefined): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("/") &&
    !/^\/[/\\]/.test(value) &&
    !value.includes("\\") &&
    !/%(?:2f|5c)/i.test(value) &&
    !hasControlOrSpace(value) &&
    !hasDotSegment(value)
  );
}

/**
 * Sanitizes a `returnTo` value into a safe internal path. Only same-site absolute
 * paths are allowed — anything else falls back to `/admin`, so login can never be
 * turned into an open redirect.
 */
export function safeReturnTo(value: string | null | undefined): string {
  return isSafeInternalPath(value) ? value : DEFAULT_POST_LOGIN_PATH;
}

/** The CMS zone's sign-in surface — deliberately not the portal's LOGIN_PATH. */
export const CMS_LOGIN_PATH = "/cms/login";

/** Where the CMS host's root lands. */
export const DEFAULT_CMS_PATH = "/cms";

/**
 * The CMS-zone counterpart to `safeReturnTo` — same open-redirect protection,
 * but additionally requires the target be inside the CMS zone (reusing
 * `isCmsPath`, the same predicate the proxy uses, rather than a second path
 * matcher that could drift from it) and falls back to `/cms` instead of
 * `/admin`.
 *
 * Without the zone check, a same-site-but-out-of-zone value like `/admin`
 * would pass `isSafeInternalPath` and land a freshly-authenticated CMS
 * operator on a host that immediately bounces them to the marketing apex.
 * `/cms/login` itself is also excluded — landing back on the sign-in form
 * reads like the login failed, so it isn't treated as a valid destination.
 */
export function safeCmsReturnTo(value: string | null | undefined): string {
  if (!isSafeInternalPath(value)) return DEFAULT_CMS_PATH;
  if (value === CMS_LOGIN_PATH) return DEFAULT_CMS_PATH;
  return isCmsPath(value) ? value : DEFAULT_CMS_PATH;
}

/** The `/cms/login` URL for an unauthenticated CMS visitor, preserving returnTo. */
export function cmsLoginRedirectUrl(pathname: string, base: URL): URL {
  const url = new URL(CMS_LOGIN_PATH, base);
  url.searchParams.set(RETURN_TO_PARAM, pathname);
  return url;
}
