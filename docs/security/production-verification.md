# Production security verification

Apply these checks in staging first, then repeat them in production. This is a
runbook only: it does not change cloud configuration from the repository.

## Application and Vercel

- Set `APP_ORIGIN` to the exact canonical HTTPS site origin, without a path,
  query, fragment, or wildcard (for example, `https://www.getkickr.com`).
- Confirm the deployment proxy overwrites, rather than forwards, client-supplied
  `X-Forwarded-Host` and `X-Forwarded-Proto` headers.
- Fetch an authenticated and a public page; confirm HTTPS, HSTS, `nosniff`,
  `DENY`, referrer/permissions policies, and the production CSP are present.
- Use browser DevTools on login, password reset, checkout, and the facilities
  flow. Resolve every CSP violation before enforcing a broader policy.

## Supabase and Edge Functions

- In Supabase Auth, allow only exact redirect URLs needed by the app; do not use
  redirect wildcards for production hosts.
- Review the Security Advisor and confirm RLS is enabled on every application
  table. Re-run this after every migration.
- Keep JWT verification enabled for `create-join-payment`, `confirm-join`, and
  `cancel-match`. Deploy `stripe-webhook` with `--no-verify-jwt` only because it
  verifies the Stripe signature itself.
- Set the production Stripe signing secret, then send a staging Stripe test
  event and verify one successful fulfillment and one invalid-signature failure.

## Resend and monitoring

- Confirm the Resend webhook uses its signing secret and targets the exact
  `/api/webhooks/resend` HTTPS endpoint.
- Send a test email with a small attachment and confirm it is forwarded. Check
  logs for rejected untrusted attachment URLs or timed-out downloads.
- Monitor deployment and Edge Function logs for generic 500 responses; use the
  correlated server-side error details for investigation rather than exposing
  provider messages to callers.
