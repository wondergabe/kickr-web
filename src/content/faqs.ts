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

/** Rendered on `/host` (host landing). */
export const hostFaqs: Faq[] = [
  {
    q: "What does it take to host a game?",
    a: "Just the kickr app. Pick a field, set the time, format, and skill level, and publish — kickr handles discovery, rosters, and payments from there.",
  },
  {
    q: "Do I have to collect money from players?",
    a: "No. Players pay in the app when they join. You never handle cash, chase payments, or sort out refunds.",
  },
  {
    q: "What if not enough people join?",
    a: "Every game has a minimum to run. If yours doesn’t hit it, kickr auto-cancels and refunds everyone — no awkward messages, no half-empty field.",
  },
  {
    q: "Do I need to be an experienced organizer?",
    a: "No. If you can pick a time and a field, you can host. kickr does the roster-wrangling, reminders, and waitlists for you.",
  },
  {
    q: "How do I start hosting?",
    a: "Download kickr on iPhone, create a game, and publish your first slot. It goes live for players near you to find and join.",
  },
];

/** Rendered on `/facilities` (B2B landing). */
export const facilityFaqs: Faq[] = [
  {
    q: "How much does it cost to partner with kickr?",
    a: "Nothing upfront. You open the field hours you’d like to fill, and you’re paid for that time on a regular schedule — whether or not a game fills.",
  },
  {
    q: "How do payouts work?",
    a: "You’re paid for the field time you give us on a regular schedule, whether or not a game fills. No cash at the door, no chasing anyone down.",
  },
  {
    q: "Do I keep control of my schedule?",
    a: "Completely. You open only the slots you want to fill, at the times that work for you. Nothing goes live without you.",
  },
  {
    q: "What happens with no-shows and refunds?",
    a: "kickr handles it — waitlists auto-promote, games that miss their minimum auto-cancel, and refunds go out automatically. Either way, you’re paid for the time you opened up.",
  },
  {
    q: "How do we get started?",
    a: "Request an invite below. We’ll set up your venue — fields, hours, and formats — and bring your first games.",
  },
];
