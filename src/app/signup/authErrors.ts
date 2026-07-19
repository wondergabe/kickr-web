import { AuthError } from "@supabase/supabase-js";
import { describePasswordProblem } from "./password";

/**
 * Turns a Supabase sign-up error into a specific, actionable message the user can
 * do something about. Supabase surfaces a stable `code` on `AuthApiError`; we key
 * off that first, then fall back to HTTP status and message text for older/edge
 * cases. Anything we don't recognize gets a clean generic line.
 *
 * Note: unlike the login form (which stays deliberately vague to avoid revealing
 * which emails exist), sign-up tells the user when an email is already taken —
 * for a facility-manager portal, "sign in instead" is worth the small enumeration
 * tradeoff, and the founder asked for fixable errors.
 */
export function signupErrorMessage(
  error: AuthError,
  attemptedPassword: string,
): string {
  const code = "code" in error ? error.code : undefined;
  const status = error.status;
  const text = error.message.toLowerCase();

  // Email already registered.
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    text.includes("already registered") ||
    text.includes("already been registered")
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  // Password rejected by Supabase's strength policy. Prefer our own breakdown of
  // exactly what's missing; fall back to a general requirements line.
  if (code === "weak_password" || text.includes("password")) {
    return (
      describePasswordProblem(attemptedPassword) ??
      "Your password needs an uppercase letter, a lowercase letter, a number, and a symbol."
    );
  }

  // Invalid / undeliverable email address.
  if (
    code === "email_address_invalid" ||
    text.includes("invalid") ||
    text.includes("valid email")
  ) {
    return "That email address doesn't look valid. Check it and try again.";
  }

  // Too many attempts.
  if (
    status === 429 ||
    (typeof code === "string" && code.includes("rate_limit"))
  ) {
    return "Too many attempts. Please wait a minute and try again.";
  }

  // Sign-ups turned off at the project level.
  if (code === "signup_disabled" || code === "email_provider_disabled") {
    return "Sign-ups aren't enabled right now. Contact your kickr admin.";
  }

  return "Could not create your account. Please try again.";
}
