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
    q: "How do I know the field is actually booked?",
    a: "Every kickr game is confirmed with the venue before it appears in the app, including the specific time slot and a named contact at the facility. We don’t list games on a we’ll-sort-it-out-later basis, so you never turn up to a field that isn’t expecting you.",
  },
  {
    q: "What happens if a kickr game gets cancelled?",
    a: "You get a full refund to the card you paid with, not store credit. If a game falls through after you’ve already travelled to the venue, your next game is on us.",
  },
  {
    q: "Does kickr use fake players to make games look full?",
    a: "No. Every player on a kickr roster is a verified account with a play history, and you can see who has confirmed before you join. We never add placeholder accounts to make a game look closer to filling than it is.",
  },
  {
    q: "What if a game doesn’t fill?",
    a: "Every game has a minimum to run. If it doesn’t hit that minimum, it auto-cancels and everyone is refunded — you’ll never drive out to an empty pitch.",
  },
  {
    q: "Is a ball provided, or do I bring my own?",
    a: "A match ball and bibs are provided at every kickr venue. It’s part of what we check before a facility is listed, so all you need to bring is boots.",
  },
  {
    q: "What skill level are kickr games?",
    a: "Each game shows the level it’s actually being played at, and you can filter by level before you book. All levels play on kickr — we just don’t make you guess what you’re walking into.",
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
    a: "Nothing. No setup fee, no subscription, no software to install. You’re paid for the field time we run games on.",
  },
  {
    q: "How do payouts work?",
    a: "You’re paid for each confirmed game on a regular schedule after it’s played. No deposits, no cash at the door, no chasing anyone down.",
  },
  {
    q: "Do I keep control of my schedule?",
    a: "Completely. You open only the slots you want to fill, at the times that work for you — and until a game is confirmed, the hour is still yours to book.",
  },
  {
    q: "What happens with no-shows and refunds?",
    a: "kickr handles it — waitlists auto-promote and refunds go out automatically. And if an hour doesn’t come together, it goes straight back to you with nothing owed either way.",
  },
  {
    q: "Do we have to give up prime time?",
    a: "No. Most partners start with one or two hours that are already open on their schedule.",
  },
  {
    q: "How do we get started?",
    a: "One hour. Tell us about your venue below, pick a time that’s already open, and we’ll run a game on it — you decide from there.",
  },
];
