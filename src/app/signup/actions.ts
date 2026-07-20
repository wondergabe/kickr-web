"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeReturnTo } from "@/lib/auth/adminGuard";
import { describePasswordProblem } from "./password";
import { isPasswordPwned } from "./pwnedPassword";
import { signupErrorMessage } from "./authErrors";

export type SignUpState = {
  error?: string;
  /** Set when the account was created but needs email confirmation before sign-in. */
  confirmEmail?: string;
};

/**
 * Creates a facility-manager account (email + password).
 *
 * Creating an account grants NO facility access on its own — a fresh user has no
 * `facility_managers` row, so `is_portal_admin` is false and they land on the
 * "claim a facility" on-ramp until an operator approves a claim. That separation
 * (authenticate here, authorize via claim review) is the ownership gate.
 *
 * If the Supabase project requires email confirmation, `signUp` returns a user
 * but no session; we surface a "check your inbox" state. If confirmation is off,
 * a session is returned immediately and we redirect into the portal.
 */
export async function signup(
  _prev: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const returnTo = safeReturnTo(formData.get("returnTo")?.toString());

  if (!email || !password) {
    return { error: "Enter your email and a password." };
  }
  // Enforce the password policy ourselves first, so the user gets a precise
  // "needs an uppercase letter and a symbol" message rather than a round-trip to
  // Supabase's generic rejection. Mirrors the project's password requirements.
  const passwordProblem = describePasswordProblem(password);
  if (passwordProblem) {
    return { error: passwordProblem };
  }
  // Reject passwords known from public breaches (the free-plan stand-in for
  // Supabase's Pro-only leaked-password protection). Fails open on any API
  // hiccup, so this never blocks signup on a third-party outage.
  if (await isPasswordPwned(password)) {
    return {
      error:
        "This password has appeared in a known data breach. Please choose a different one.",
    };
  }

  const supabase = await createClient();
  // Tag the account as a facility manager. The Confirm-signup email template
  // branches on `.Data.role` ({{ if eq .Data.role "manager" }}) to send managers
  // the portal confirmation email; iOS player signups aren't tagged and fall to
  // the player branch, so no app change is needed.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { role: "manager" } },
  });

  if (error) {
    // Map the specific Supabase failure to something the user can act on.
    return { error: signupErrorMessage(error, password) };
  }

  // Confirmation required: no session yet. Show the check-inbox state.
  if (!data.session) {
    return { confirmEmail: email };
  }

  redirect(returnTo);
}
