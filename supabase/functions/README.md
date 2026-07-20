# supabase/functions — offline backup of the deployed edge functions

These are **verbatim source backups** of the four Supabase Edge Functions running on
the prod project **`Pickup App` (`xrduhifwueagtlwibhme`)**, pulled from the deployed
code on **2026-07-20** to close a disaster-recovery gap (previously the functions
existed only as deployed code, not in version control).

> Like the rest of `supabase/`, this folder is **not** a linked Supabase project
> (see `../README.md`). It's a source-of-truth copy for review + redeploy, not a
> `supabase start` workspace.

## Layout

```
functions/
  _shared/
    supabase.ts   — Stripe + service-role/user Supabase clients, fulfillJoin()
    pricing.ts    — computeAmountCents() (server-side join-fee math)
    payments.ts   — refundAllConfirmed() (idempotent 100% refunds)
  create-join-payment/index.ts   imports ../_shared/{pricing,supabase}
  confirm-join/index.ts          imports ../_shared/supabase
  cancel-match/index.ts          imports ../_shared/{supabase,payments}
  stripe-webhook/index.ts        imports ../_shared/supabase
```

## Deploy

Each function is deployed by slug. **`stripe-webhook` must be deployed with
`--no-verify-jwt`** — Stripe calls it directly with no Supabase JWT; it authenticates
by verifying the Stripe **signature** (`STRIPE_WEBHOOK_SECRET`) instead. The other
three require a caller JWT (default `verify_jwt = true`).

| Function | `verify_jwt` | Deploy |
|---|---|---|
| `create-join-payment` | ✅ true (default) | `supabase functions deploy create-join-payment` |
| `confirm-join`        | ✅ true (default) | `supabase functions deploy confirm-join` |
| `cancel-match`        | ✅ true (default) | `supabase functions deploy cancel-match` |
| `stripe-webhook`      | ❌ **false**      | `supabase functions deploy stripe-webhook --no-verify-jwt` |

## Required secrets (set via `supabase secrets set` / dashboard → Edge Functions)

- `STRIPE_SECRET_KEY` — Stripe API key (server-side).
- `STRIPE_WEBHOOK_SECRET` — signing secret for the `stripe-webhook` endpoint (from the Stripe dashboard).
- `SUPABASE_URL` — project URL (injected by the platform, but referenced explicitly).
- `SUPABASE_SERVICE_ROLE_KEY` — service-role key; used only for trusted, verified writes (bypasses RLS).
- `SUPABASE_ANON_KEY` — anon key; used to build the caller-JWT-scoped client so reads respect RLS.

## Notes

- `_shared/pricing.ts` references a `pricing.test.ts` that is not part of the deployed
  bundle and so is not included here.
- `cancel-match` calls the `cancel_match_cleanup(p_match_id, p_reason)` RPC in the DB.
- These are a snapshot; if a function is edited in the dashboard, re-pull so this copy
  doesn't drift.
