"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeReturnTo } from "@/lib/auth/adminGuard";
import { hasPortalAccess } from "@/lib/auth/portalAccess";
import { PLAYER_ACCOUNT_MESSAGE } from "./playerAccount";

export type LoginState = {
  error?: string;
  /**
   * Set when the credentials were correct but the account has no facility side
   * — the form uses it to point them at the app instead of at a retry.
   */
  playerAccount?: boolean;
};

/**
 * Signs a user in with email + password (spec A2/A3/A6).
 *
 * On success, creates the Supabase cookie session and redirects to the (sanitized)
 * returnTo path. On failure, returns a single generic message — identical for a
 * wrong password and an unknown email — so the form never reveals which accounts
 * exist, and no credential ever appears in the response.
 */
export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const returnTo = safeReturnTo(formData.get("returnTo")?.toString());

  if (!email || !password) {
    return { error: "Enter your email and password." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: "Invalid email or password." };
  }

  // Right credentials, wrong product. The app and the portal share one Supabase
  // auth pool, so a player's app login works here too — refuse it and drop the
  // session rather than landing them in a portal with nothing for them. An
  // account that is both (plays in the app, manages a venue here) passes.
  if (!(await hasPortalAccess(supabase, data.user))) {
    await supabase.auth.signOut();
    return { error: PLAYER_ACCOUNT_MESSAGE, playerAccount: true };
  }

  redirect(returnTo);
}

/** Signs the current user out and returns them to the login page (spec A4). */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
