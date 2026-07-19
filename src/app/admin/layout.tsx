import type { Metadata } from "next";

// The facility portal is private: never indexed, never in a sitemap. Child
// pages inherit this unless they explicitly override robots — don't.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
