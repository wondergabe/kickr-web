"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { describePasswordProblem } from "@/app/signup/password";
import { hasPortalAccess } from "@/lib/auth/portalAccess";

export type ResetPasswordState = { error?: string };

/**
 * Sets a new password for the user whose recovery session was established by
 * /auth/confirm. Enforces the same password policy as sign-up, then redirects
 * into the portal — they're now fully signed in.
 */
export async function updatePassword(
  _prev: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const problem = describePasswordProblem(password);
  if (problem) return { error: problem };
  if (password !== confirm) return { error: "The two passwords don't match." };

  const supabase = await createClient();

  // Without a recovery session, there's no user to update — the link was never
  // completed (or expired). Send them back to request a fresh one.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password?expired=1");

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      error:
        error.message ||
        "Could not update your password. Request a new link and try again.",
    };
  }

  // Recovery mints a session for whoever holds the link, and app players share
  // this auth pool — so the same portal/player rule as sign-in applies. Their
  // new password is set (they asked for it; it works in the app); what they
  // don't get is a portal session.
  if (!(await hasPortalAccess(supabase, user))) {
    await supabase.auth.signOut();
    redirect("/login?player=1");
  }

  redirect("/admin");
}
