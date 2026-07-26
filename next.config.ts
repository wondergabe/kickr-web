import type { NextConfig } from "next";

/**
 * Baseline security headers applied to every response. Deliberately conservative:
 * no resource-restricting Content-Security-Policy (which would risk breaking
 * Stripe.js / Supabase / Next's inline runtime) — only transport, MIME-sniffing,
 * clickjacking, and referrer hardening. `frame-ancestors 'none'` is framing-only,
 * so it blocks nothing the app loads.
 */
const securityHeaders = [
  // Force HTTPS for two years, including the portal.* subdomain.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  // Disallow MIME-type sniffing.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Clickjacking protection — no page here is meant to be framed.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  // Don't leak full URLs (path + query) to third-party origins.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The web app needs neither camera nor microphone.
  { key: "Permissions-Policy", value: "camera=(), microphone=()" },
];

const nextConfig: NextConfig = {
  // Drop the `X-Powered-By: Next.js` fingerprinting header.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
