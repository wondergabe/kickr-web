import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { KickrMark } from "@/components/brand/KickrMark";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ResetPasswordForm } from "./ResetPasswordForm";

// Private auth surface: never indexed, never in a sitemap.
export const metadata: Metadata = {
  title: "Set a new password",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  // /auth/confirm establishes the recovery session before redirecting here. If
  // there's no session, the visitor arrived without a valid link — don't show
  // the form, point them back to request one.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <main className="w-full max-w-md">
        <div className="flex flex-col items-center text-center">
          <KickrMark size={56} />
          <h1 className="mt-5 text-2xl font-bold tracking-tight">
            Set a new password
          </h1>
          {user ? (
            <p className="mt-2 text-base text-muted">
              Choose a new password for{" "}
              <span className="font-medium text-foreground">{user.email}</span>.
            </p>
          ) : null}
        </div>

        <div className="mt-8">
          {user ? (
            <ResetPasswordForm />
          ) : (
            <Card as="div" className="p-6 text-center sm:p-8">
              <h2 className="text-lg font-semibold tracking-tight">
                This link isn&rsquo;t valid
              </h2>
              <p className="mt-2 text-muted">
                Your reset link is invalid or has expired. Request a new one and
                we&rsquo;ll email you a fresh link.
              </p>
              <Button
                href="/forgot-password"
                variant="secondary"
                size="md"
                className="mt-6"
              >
                Request a new link
              </Button>
            </Card>
          )}
        </div>
      </main>
      <footer className="mt-10 text-sm text-secondary">
        <Link href="/" className="transition-colors hover:text-foreground">
          ← Back to getkickr.com
        </Link>
      </footer>
    </div>
  );
}
