"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeCmsReturnTo } from "@/lib/auth/adminGuard";
import { isCmsOperator } from "@/lib/db/cmsOperator";

export type CmsLoginState = { error?: string };

/**
 * Signs a CMS operator in (see src/app/login/actions.ts for the portal's
 * equivalent, which this mirrors).
 *
 * Every failure — unknown email, wrong password, or a valid credential that is
 * not a CMS operator — returns the identical message, so this login never
 * reveals which accounts exist. The iOS app, the portal, and the CMS all
 * authenticate against one shared Supabase auth pool, so a facility manager's
 * (or player's) password is a valid credential here too — the operator check
 * and the signOut() below are what actually keep them out.
 */
export async function login(
  _prev: CmsLoginState,
  formData: FormData,
): Promise<CmsLoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const returnTo = safeCmsReturnTo(formData.get("returnTo")?.toString());

  if (!email || !password) {
    return { error: "Enter your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: "Invalid email or password." };
  }

  if (!(await isCmsOperator(supabase))) {
    // signInWithPassword already minted a session by this point — drop it, or
    // a valid-but-non-operator credential would leave a live CMS-host cookie.
    await supabase.auth.signOut();
    return { error: "Invalid email or password." };
  }

  redirect(returnTo);
}

/** Signs the current CMS operator out and returns them to the CMS's own login. */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/cms/login");
}
