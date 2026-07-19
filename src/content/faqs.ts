/**
 * FAQ content — the single source of truth for both the visible `<FAQ>`
 * accordions and the FAQPage JSON-LD built from `faqPageNode`. Reword here and
 * only here; the schema and the page can never drift apart.
 *
 * `Faq` is structurally identical to the `QA` type `<FAQ>` renders and the
 * `FaqItem` type the schema layer consumes.
 */
export type Faq = { q: string; a: string };

/** Rendered on `/` (player landing). */
export const playerFaqs: Faq[] = [
  {
    q: "How much does it cost to play?",
    a: "You pay a flat price when you claim a spot — shown up front, no surprises. Cancel in time and the refund is automatic.",
  },
  {
    q: "What if a game doesn’t fill?",
    a: "Every game has a minimum to run. If it doesn’t hit that minimum, it auto-cancels and everyone is refunded — you’ll never drive out to an empty pitch.",
  },
  {
    q: "Do I need to be any good?",
    a: "No. kickr matches on reliability and logistics, never skill level. All levels are welcome and every game is open.",
  },
  {
    q: "How do I pay?",
    a: "In a tap with Apple Pay when you reserve your spot. Refunds go back the same way, automatically.",
  },
  {
    q: "Where is kickr available?",
    a: "We’re launching city by city. Get the app to see games near you as we roll out to your area.",
  },
];

/** Rendered on `/facilities` (B2B landing). */
export const facilityFaqs: Faq[] = [
  {
    q: "How much does it cost?",
    a: "Nothing upfront. You set your wholesale rate; players pay a retail price that includes kickr’s margin. You’re paid on your rate.",
  },
  {
    q: "How do payouts work?",
    a: "Players pay when they book. You’re paid out on your wholesale price on a regular schedule — no cash at the door, no chasing anyone down.",
  },
  {
    q: "Do I keep control of my schedule and pricing?",
    a: "Completely. You publish only the slots you want to fill, at the times and prices you choose. Nothing goes live without you.",
  },
  {
    q: "What happens with no-shows and refunds?",
    a: "kickr handles it. Waitlists auto-promote, games that miss their minimum auto-cancel, and refunds go out automatically.",
  },
  {
    q: "How do I get started?",
    a: "Request access below. We’ll set up your venue — fields, hours, and pricing — and get your first slots live.",
  },
];
