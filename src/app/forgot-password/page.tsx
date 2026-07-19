import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { KickrMark } from "@/components/brand/KickrMark";

// Private auth surface: never indexed, never in a sitemap.
export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <main className="w-full max-w-md">
        <div className="flex flex-col items-center text-center">
          <KickrMark size={56} />
          <h1 className="mt-5 text-2xl font-bold tracking-tight">
            Reset your password
          </h1>
          <p className="mt-2 text-base text-muted">
            Enter your email and we&rsquo;ll send you a link to set a new one.
          </p>
        </div>

        {expired ? (
          <p className="mt-6 rounded-lg bg-amber-500/10 px-4 py-2.5 text-center text-sm text-amber-800">
            That reset link was invalid or has expired. Request a new one below.
          </p>
        ) : null}

        <div className="mt-8">
          <ForgotPasswordForm />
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
