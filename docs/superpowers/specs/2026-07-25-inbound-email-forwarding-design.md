# Inbound email forwarding — design

**Date:** 2026-07-25
**Status:** approved, ready to implement

## Problem

The site publishes `hello@getkickr.com` and `privacy@getkickr.com` on the homepage,
support page, terms, privacy policy, and footer. Nothing reads those mailboxes.

Resend is already configured to receive: the `getkickr.com` domain is verified with
receiving **enabled**, MX points at Resend (`inbound-smtp.us-east-1.amazonaws.com`),
and an `email.received` webhook exists. But that webhook points at the site root
(`https://www.getkickr.com/`), which renders the homepage and ignores the payload.

Mail is **not** lost: Resend stores every received message and shows it in the
dashboard's Receiving tab regardless of what the webhook does. The problem is
narrower — nothing notifies the founder that mail arrived, and Resend's dashboard
offers no reply UI (replying is API-only, requiring hand-set `In-Reply-To` and
`References` headers). So a published address behaves like a log to be polled
rather than an inbox.

## Goal

Forward all inbound mail to a real inbox that the founder reads, with enough
fidelity that replying works normally.

Explicitly **not** in scope: storing mail in Supabase, an `/admin/inbox` UI,
threading, or auto-responses. Forwarding is the whole feature.

## Two facts that shape the design

1. **The webhook payload has no body.** `email.received` carries only metadata —
   `email_id`, `from`, `to`, `cc`, `bcc`, `received_for`, `message_id`, `subject`,
   and attachment *metadata* (id, filename, content type). The body and attachment
   bytes must be fetched from the Received Emails API using `email_id`. A handler
   that only reads the webhook body would forward empty emails.

2. **MX covers the entire domain.** There is no mailbox behind any `@getkickr.com`
   address — Resend receives all of them. This makes a mail loop a real hazard: any
   bounce, vacation auto-reply, or misdirected reply that lands back on the domain
   re-triggers the webhook. A loop guard is mandatory, not defensive polish.

## Approach

A single Next.js Route Handler that verifies, fetches, composes, and forwards.

```
POST /api/webhooks/resend
  ├─ read RAW body (svix signatures break on re-serialization)
  ├─ verify svix-id / svix-timestamp / svix-signature  ──fail──> 401
  ├─ ignore events that aren't email.received          ─────────> 200
  ├─ loop guard: sender is our own forwarder address?  ─────────> 200
  ├─ GET /emails/receiving/{email_id}        → html, text, headers
  ├─ GET attachment content for each id      → base64
  └─ send forward                                      ─────────> 200
```

### Why not the SDK's built-in `receiving.forward()`

The Resend SDK ships `emails.receiving.forward({ emailId, to, from })`, which
looks like it replaces this entire handler. Reading its implementation, it does
`get()` → download raw MIME → parse → re-post to `/emails`. Two omissions rule it
out:

- **It sets no `reply_to`.** The forward arrives from `gabe@getkickr.com`, so
  Reply in Gmail would address a domain with no mailbox — the reply goes back to
  Resend, re-triggers this webhook, and never reaches the person who wrote in.
- **It keeps the subject verbatim.** No way to tell which address was hit, and in
  `passthrough` mode no indication of the original sender anywhere in the message.

Composing the forward ourselves costs one extra API call and buys a working Reply,
a tagged subject, and a visible sender.

### Inline attachments

`receiving.get()` defaults to `html_format: 'data_uri'`, so inline images are
already embedded in the HTML body. Downloading them again from the attachments
API would duplicate the bytes — charging them twice against the size budget and
putting an attachment chip on every signature logo. Inline-disposition
attachments are therefore skipped whenever an HTML body exists to embed them in,
and kept when it does not.

### Why a route handler rather than a Supabase edge function

The existing webhook in this repo (`stripe-webhook`) is a Supabase edge function,
so that was the obvious precedent to weigh. Route handler wins here because the
work is pure I/O against Resend with no database involvement — putting it in an
edge function would mean a second deploy target, a second secret store, and a
`supabase/functions/` backup to keep from drifting, all to reach an API the web app
can call directly. If this later grows a Supabase-persisted archive, revisit.

### The forwarded message

| Field | Value |
|---|---|
| From | `Kickr <gabe@getkickr.com>` — a verified sending address on the domain |
| To | `gabe.ramos097@gmail.com` |
| Reply-To | the original sender, so Reply in Gmail reaches them, not Resend |
| Subject | `[hello@] Original subject` — tagged with the address it hit |
| Body | original HTML/text, with a From/To/Date header block prepended |
| Attachments | re-attached by filename |

The subject tag comes from the inbound recipient, so `hello@` and `privacy@` are
distinguishable at a glance without opening the message. All addresses at the
domain are forwarded (catch-all) — a typo'd or newly published address should
still reach the inbox rather than vanish.

### Module boundaries

Per CONTRIBUTING §2, branching logic lives in pure functions so the interesting
behavior is testable without mocks:

- `src/lib/email/inbound.ts` — pure. Owns the payload types, `isSelfSent()`,
  `capAttachments()`, and `buildForward()`, which maps
  `(event, fullEmail, attachments) → ForwardMessage`. No network, no env reads.
- `src/app/api/webhooks/resend/route.ts` — thin I/O. Verification, two fetches,
  one send, status codes. Reads env at request time.

`ForwardMessage` is the interface between them: the route can be changed to use a
different mail provider without touching composition logic, and composition can be
tested with a literal payload and no HTTP.

## Error handling

| Case | Response | Reasoning |
|---|---|---|
| Missing/invalid signature | 401 | Fail closed. Svix does not retry a 401. |
| Missing webhook secret in env | 401 | Misconfiguration must not silently accept unsigned requests. |
| Event type isn't `email.received` | 200 | Not an error; nothing to do. |
| Loop guard trips | 200 | Deliberate no-op — retrying would not help. |
| Fetch or send failure | 500 | Svix retries. |

The send is the **last** step, so a retry after a failed fetch cannot double-send.
The remaining exposure is a lost 200 after a successful send, which duplicates the
forward. Accepted: a rare duplicate email in a personal inbox is cheaper than a
dedup table, and the "no database" scope decision rules out the storage that
idempotency would require.

Attachments are capped at ~30MB total (Resend's send ceiling is 40MB). Anything
over is dropped and noted in the body. Without this, one oversized email would fail
the send, return 500, and be retried indefinitely — a single message wedging the
pipeline.

## Configuration

Two server-only secrets, neither `NEXT_PUBLIC_`:

- `RESEND_API_KEY` — fetching received mail and sending the forward
- `RESEND_WEBHOOK_SECRET` — svix signature verification

Placeholders go in `.env.example`; real values in `.env.local` (git-ignored) and
Vercel project env. Addresses are module constants, not env — they are not secret
and a typo in an env var would fail silently at runtime rather than at typecheck.

### Security note

CONTRIBUTING §3 states "there is no API server to hide behind — every client talks
to Supabase directly." This route is the first server-side surface in the repo
holding a privileged third-party secret, so that sentence needs a carve-out.

The trust boundary itself is unchanged: this route touches no user data, no
Supabase client, and no RLS-governed table. It authenticates by signature the same
way `stripe-webhook` does, and the API key never reaches the browser. What changes
is that the repo now has one server-only secret, which must be set in Vercel rather
than in any `NEXT_PUBLIC_` var.

## Proxy interaction

`src/proxy.ts` runs on this path — the matcher `/((?!_next/|.*\.).*)` does not
exclude `/api/`. This is safe: `isPortalPath()` returns false for `/api/...`, so on
the apex host the proxy returns `NextResponse.next()` and no Supabase lookup
occurs. No proxy change is needed.

The one sharp edge: a POST to `portal.getkickr.com/api/webhooks/resend` would be
307-redirected to the apex. Since the webhook URL is configured by us and points at
`www.`, this is not reachable in practice, and narrowing the shared matcher would
touch a file other sessions are working in. Left alone deliberately.

## Testing

Unit (`src/lib/email/inbound.test.ts`) — pure, no mocks:
- subject tagging derives from the inbound recipient
- Reply-To is the original sender
- attachments under the cap pass through; over the cap are dropped and noted
- self-sent detection is case-insensitive and tolerates `Name <addr>` forms

Server (`src/app/api/webhooks/resend/route.server.test.ts`) — fetch and verify mocked:
- invalid signature → 401, no fetch, no send
- absent webhook secret → 401
- event type other than `email.received` → 200, no send
- mail from our own forwarder address → 200, no send (loop guard)
- happy path → fetches by `email_id`, sends with correct from/to/replyTo/subject
- fetch failure → 500 and no send attempted

## Manual steps after merge

1. Copy the signing secret from the Resend dashboard webhook into
   `RESEND_WEBHOOK_SECRET` (local `.env.local` and Vercel).
2. Add `RESEND_API_KEY` in Vercel.
3. Repoint the webhook endpoint from `https://www.getkickr.com/` to
   `https://www.getkickr.com/api/webhooks/resend`.
4. Send a test email to `hello@getkickr.com` and confirm it lands in Gmail with a
   working Reply.
