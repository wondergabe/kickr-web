import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./LoginForm";
import { safeCmsReturnTo } from "@/lib/auth/adminGuard";
import { KickrMark } from "@/components/brand/KickrMark";

// Private sign-in for CMS operators: never indexed, never in a sitemap.
export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function CmsLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;
  const dest = safeCmsReturnTo(returnTo);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <main className="w-full max-w-md">
        <div className="flex flex-col items-center text-center">
          <KickrMark size={56} />
          <h1 className="mt-5 text-2xl font-bold tracking-tight">
            Sign in to the kickr CMS
          </h1>
          <p className="mt-2 text-base text-muted">
            For CMS operators — author and publish the public website.
          </p>
        </div>
        <div className="mt-8">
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
