import type { NextConfig } from "next";

/**
 * Baseline security headers applied to every response. The resource policy is
 * production-only so local development tooling remains frictionless.
 */
const productionContentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: https:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.clarity.ms",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com https://*.clarity.ms",
].join("; ");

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
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Content-Security-Policy", value: productionContentSecurityPolicy }]
    : []),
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
