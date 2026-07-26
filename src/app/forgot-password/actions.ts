"use server";

import { getAppOrigin } from "@/lib/auth/origin";
import { createClient } from "@/lib/supabase/server";

export type ForgotPasswordState = { sent?: boolean; error?: string };

/**
 * Emails a password-reset link. The link points at /auth/confirm, which turns the
 * token into a session and forwards to /reset-password.
 *
 * The response is intentionally the same whether or not the email has an account,
 * so the form can't be used to discover which emails are registered.
 */
export async function requestPasswordReset(
  _prev: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Enter your email." };

  const origin = getAppOrigin();
  const redirectTo = new URL(
    "/auth/confirm?next=/reset-password",
    origin,
  ).toString();

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo });

  // Always report success — never reveal whether the account exists.
  return { sent: true };
}
