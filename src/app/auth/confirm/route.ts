import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeReturnTo } from "@/lib/auth/adminGuard";

/**
 * Turns an emailed auth token into a real cookie session, then redirects onward.
 * This is the piece a raw Supabase link needs on a server-rendered app: the
 * default email link drops its token in a URL hash fragment that only the browser
 * can read, so with no client-side Supabase there's nothing to catch it. Here we
 * verify the token server-side and set the session cookies.
 *
 * Handles both current Supabase email styles:
 *  - token_hash + type  → verifyOtp (the recommended SSR flow; set the email
 *    template to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`)
 *  - code               → exchangeCodeForSession (PKCE / default ConfirmationURL)
 *
 * Used by password recovery (→ /reset-password) and email confirmation.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeReturnTo(searchParams.get("next"));

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }

  // Bad or expired link: send them somewhere they can start over.
  return NextResponse.redirect(new URL("/forgot-password?expired=1", request.url));
}
