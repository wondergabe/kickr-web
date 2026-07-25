import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./LoginForm";
import { safeReturnTo } from "@/lib/auth/adminGuard";
import { KickrMark } from "@/components/brand/KickrMark";
import { PlayerAccountNotice } from "./playerAccount";

// Private sign-in for facility managers: never indexed, never in a sitemap.
export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; player?: string }>;
}) {
  const { returnTo, player } = await searchParams;
  const dest = safeReturnTo(returnTo);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <main className="w-full max-w-md">
        <div className="flex flex-col items-center text-center">
          <KickrMark size={56} />
          <h1 className="mt-5 text-2xl font-bold tracking-tight">
            Sign in to the facility portal
          </h1>
          <p className="mt-2 text-base text-muted">
            For facility managers — run your venue&rsquo;s pricing and slot
            board.
          </p>
        </div>
        <div className="mt-8">
          {/* Set by the password-reset bounce: the reset completed, but the
              account has no facility side, so it never got a portal session. */}
          {player ? (
            <div className="mb-4">
              <PlayerAccountNotice />
            </div>
          ) : null}
          <LoginForm returnTo={dest} />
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
