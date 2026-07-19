import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "./SignUpForm";
import { safeReturnTo } from "@/lib/auth/adminGuard";
import { KickrMark } from "@/components/brand/KickrMark";

// Private manager sign-up: never indexed, never in a sitemap.
export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false, follow: false },
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;
  const dest = safeReturnTo(returnTo);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <main className="w-full max-w-md">
        <div className="flex flex-col items-center text-center">
          <KickrMark size={56} />
          <h1 className="mt-5 text-2xl font-bold tracking-tight">
            Create your facility account
          </h1>
          <p className="mt-2 text-base text-muted">
            Sign up, then claim your venue — we verify every claim before you
            can manage it.
          </p>
        </div>
        <div className="mt-8">
          <SignUpForm returnTo={dest} />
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
