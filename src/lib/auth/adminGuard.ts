/**
 * Pure routing helpers for the /admin auth boundary (spec A1).
 *
 * No Supabase, no I/O — just the decision of "is this a protected admin path,
 * and where do we send an unauthenticated visitor." Kept pure so it's trivially
 * testable without a network or a database.
 */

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
 * True for a same-site absolute path — anything else (a full URL, a
 * protocol-relative `//host`, or nothing) is unsafe to redirect to. Shared by
 * every `safe*ReturnTo` variant so the open-redirect check lives in one place.
 */
function isSafeInternalPath(value: string | null | undefined): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//")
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
 * but falls back to `/cms` instead of `/admin`. Used unchanged, `safeReturnTo`
 * would bounce a CMS operator with a missing or hostile `returnTo` at `/admin`,
 * which the CMS host then redirects away to the marketing apex.
 */
export function safeCmsReturnTo(value: string | null | undefined): string {
  return isSafeInternalPath(value) ? value : DEFAULT_CMS_PATH;
}

/** The `/cms/login` URL for an unauthenticated CMS visitor, preserving returnTo. */
export function cmsLoginRedirectUrl(pathname: string, base: URL): URL {
  const url = new URL(CMS_LOGIN_PATH, base);
  url.searchParams.set(RETURN_TO_PARAM, pathname);
  return url;
}
