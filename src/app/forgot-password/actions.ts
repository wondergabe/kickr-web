"use server";

import { headers } from "next/headers";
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

  // Build the redirect against the current origin so the link returns to the
  // same host (portal subdomain in prod, localhost in dev).
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const origin = host ? `${proto}://${host}` : "";
  const redirectTo = `${origin}/auth/confirm?next=/reset-password`;

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo });

  // Always report success — never reveal whether the account exists.
  return { sent: true };
}
