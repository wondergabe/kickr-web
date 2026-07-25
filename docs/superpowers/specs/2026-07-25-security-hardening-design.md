# Security Hardening Design

## Goal

Resolve the repository-level security findings without changing production
infrastructure directly. Code changes are made only on
`codex/security-hardening`; production settings are delivered as a verification
runbook for the owner to apply in staging and production.

## Considered approaches

1. Patch only dependencies. Fast, but leaves redirect and webhook weaknesses.
2. Patch code and directly alter production settings. Complete but unsafe without
   explicit access, staging validation, and a deployment rollback plan.
3. **Recommended: isolated code hardening plus a production runbook.** This fixes
   all repository-controlled risks while preserving the owner’s control over
   Supabase, Vercel, Stripe, and GitHub configuration.

## Code changes

1. Upgrade Next.js and `@next/third-parties` to a release outside the audited
   advisory range, then refresh the lockfile and audit production dependencies.
2. Replace prefix-only `returnTo` validation with same-origin URL validation.
   Reject backslashes, protocol-relative values, malformed values, and external
   origins. Cover login, signup, and auth-confirm redirect consumers with unit
   tests.
3. Replace reset-link origin construction from forwarded request headers with a
   single allowlisted origin resolver. Production uses the configured canonical
   portal origin; development accepts only an explicit local origin.
4. Harden the Resend inbound webhook before expensive body parsing and external
   downloads: enforce a small request-body limit, validate attachment download
   URLs as HTTPS Resend URLs, and apply a bounded fetch timeout.
5. Return stable public errors from payment Edge Functions while preserving
   detailed server-side logs. Do not expose Stripe, Postgres, or service-role
   errors to callers.
6. Add a baseline CSP that preserves required Next, GA, and Clarity behavior.
   The policy will be introduced conservatively and tested against the existing
   production integrations; it will not claim protection that is unverified.
7. Add an operational runbook covering Supabase Auth redirect URLs and RLS,
   Vercel forwarding/proxy behavior, Stripe webhook configuration, and Edge
   Function JWT modes. The runbook does not modify those systems.

## Testing and verification

- Add a failing regression test before each behavioral fix.
- Run targeted unit tests for auth routing, reset-origin handling, webhook
  validation, and Edge Function helpers where the project can run them locally.
- Run lint, typecheck, unit tests, build, and `npm audit --omit=dev` after the
  dependency update.
- Do not run networked Supabase integration tests against production.

## Non-goals

- No schema, RLS, payment, or authentication-provider changes in production.
- No broad backend rewrite or unrelated cleanup.
- No changes to Claude’s shared checkout.
