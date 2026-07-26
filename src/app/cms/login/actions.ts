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

  // signInWithPassword already minted a session by this point — it must be
  // dropped on every non-success path from here, including a transport
  // failure that makes isCmsOperator() reject outright (it only fails closed
  // on an RPC *error*, not on the call throwing). Otherwise a valid-but-
  // non-operator credential — or a flaky RPC — could leave a live CMS-host
  // cookie behind. redirect() below throws by design (that's how Next
  // performs it), so the success path stays outside this try/catch.
  let operator: boolean;
  try {
    operator = await isCmsOperator(supabase);
  } catch (err) {
    // Fail closed (the caller still sees the generic message below) but log
    // server-side — otherwise a transport failure tells a legitimate operator
    // "Invalid email or password." with no trace to debug from.
    console.error("[cms-login] isCmsOperator check failed", err);
    await signOutQuietly(supabase);
    return { error: "Invalid email or password." };
  }

  if (!operator) {
    await signOutQuietly(supabase);
    return { error: "Invalid email or password." };
  }

  redirect(returnTo);
}

/**
 * `supabase.auth.signOut()`, but a rejection from it is never allowed to
 * escape and change what the caller sees — every call site here has already
 * decided on its `{ error }` return value, and a thrown signOut() must not
 * override that with an unhandled exception while leaving the session live.
 */
async function signOutQuietly(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<void> {
  try {
    await supabase.auth.signOut();
  } catch (err) {
    console.error("[cms-login] signOut failed", err);
  }
}

/** Signs the current CMS operator out and returns them to the CMS's own login. */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await signOutQuietly(supabase);
  redirect("/cms/login");
}
