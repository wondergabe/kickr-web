// stripe-webhook
//
// Source-of-truth backstop: if the app is killed after the user authorizes but
// before confirm-join runs, Stripe still delivers payment_intent.succeeded here
// and the reservation is created. Idempotent with confirm-join.
//
// Deploy WITHOUT JWT verification:  supabase functions deploy stripe-webhook --no-verify-jwt
// Then add the endpoint + signing secret (STRIPE_WEBHOOK_SECRET) in the Stripe dashboard.

import { fulfillJoin, serviceClient, stripe } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!signature || !secret) return new Response("Missing signature.", { status: 400 });

  let event;
  try {
    const body = await req.text();
    // Async variant is required on Deno (Web Crypto).
    event = await stripe.webhooks.constructEventAsync(body, signature, secret);
  } catch (e) {
    console.warn("[stripe-webhook] signature verification failed", e);
    return new Response("Invalid signature.", { status: 400 });
  }

  if (event.type === "payment_intent.succeeded") {
    // deno-lint-ignore no-explicit-any
    const intent = event.data.object as any;
    const meta = intent.metadata ?? {};
    if (meta.match_id && meta.player_id) {
      try {
        await fulfillJoin(serviceClient(), {
          matchId: meta.match_id,
          playerId: meta.player_id,
          paymentIntentId: intent.id,
          position: meta.position || "any",
          note: meta.note || null,
        });
      } catch (e) {
        // Log and 500 so Stripe retries.
        console.error("fulfillJoin failed", e);
        return new Response("fulfillment failed", { status: 500 });
      }
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
