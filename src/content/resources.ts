import { isKebabSlug } from "./slug";

/**
 * Editorial content — pillars (comprehensive topic pages) and spokes (one
 * long-tail question each). Typed TS module for now; shaped so a CMS/DB can
 * replace it later. `updated` drives <lastmod> and dateModified.
 *
 * Linking rules (enforced by the templates): every spoke links UP to its
 * pillar with descriptive anchor text; every pillar links DOWN to all its
 * spokes. No spoke↔spoke cross-linking.
 */
export type ResourceSection = {
  heading: string;
  paragraphs: string[];
};

export type PillarRecord = {
  /** Lowercase kebab-case; URL is /resources/{slug}. */
  slug: string;
  /** Page h1. */
  title: string;
  /** ≤160 chars; answers the topic's core question. */
  metaDescription: string;
  /** 1–2 sentence direct answer rendered right after the h1. */
  quickAnswer: string;
  /** ISO date (YYYY-MM-DD) content last materially changed. */
  updated: string;
  intro: string[];
  sections: ResourceSection[];
  /** Descriptive anchor text spokes use when linking up to this pillar. */
  anchor: string;
};

export type SpokeRecord = {
  /** Lowercase kebab-case; URL is /resources/{pillarSlug}/{slug}. */
  slug: string;
  pillarSlug: string;
  /** Page h1 — phrased as the query it answers. */
  title: string;
  metaDescription: string;
  quickAnswer: string;
  datePublished: string;
  updated: string;
  sections: ResourceSection[];
  /** Descriptive anchor text the pillar uses when linking down to this spoke. */
  anchor: string;
};

export const pillars: PillarRecord[] = [
  {
    slug: "pickup-soccer",
    title: "Pickup soccer, explained",
    metaDescription:
      "What pickup soccer is, how games work, and how kickr makes them reliable — rosters, minimums, flat prices, and automatic refunds.",
    quickAnswer:
      "Pickup soccer is casual, open-invite soccer: you join a game, pay your share, and play. kickr makes it reliable — every game shows a live roster and a minimum to run, and if it doesn’t fill, it’s cancelled and refunded automatically.",
    updated: "2026-07-19",
    anchor: "the full guide to pickup soccer",
    intro: [
      "Pickup soccer is the game most of us started with: no league, no season, no commitment — just a field, a ball, and whoever shows up. The hard part has never been the soccer. It’s the showing up.",
      "This guide covers how pickup works, what usually breaks it, and how kickr fixes the showing-up problem so the game you booked is the game that runs.",
    ],
    sections: [
      {
        heading: "What counts as pickup soccer",
        paragraphs: [
          "Pickup is any open, casual game where the roster forms per game instead of per season. Formats vary — 5v5 on small turf, 7v7 on a half field, the occasional full-sided game — but the deal is the same: claim a spot, split the cost, play.",
          "There are no tryouts and no standings. A good pickup game mixes strangers and regulars, first-timers and ex-club players, and still works, because the point is the run, not the result.",
        ],
      },
      {
        heading: "Why pickup games fall apart",
        paragraphs: [
          "Most pickup dies in the group chat. Fifteen people say “in”, eight show up, the field costs the same either way, and the organizer eats the difference — or starts chasing people for cash at the sideline.",
          "The failure isn’t skill or interest. It’s that nobody can see, before leaving the house, whether tonight’s game actually has enough players. One flaky evening is enough to kill a weekly run.",
        ],
      },
      {
        heading: "How kickr games work",
        paragraphs: [
          "Every kickr game is posted with a real field, a start time, a flat price, and a minimum number of players for it to run. You claim a spot and pay in a tap with Apple Pay — no cash, no IOUs.",
          "The roster is live. You watch the game fill, and once it hits its minimum, it’s locked in. If it doesn’t get there in time, it auto-cancels and every player is refunded automatically. You never drive out to an empty pitch, and no organizer is left holding the bill.",
        ],
      },
      {
        heading: "Skill levels and who can play",
        paragraphs: [
          "kickr doesn’t gatekeep on skill. Games are matched on reliability and logistics — who actually shows up — never on how good you are. All levels are welcome, and every game is open.",
          "That’s a deliberate choice: pickup stays fun when the bar for entry is “wants to play”, not “played in college”.",
        ],
      },
    ],
  },
];

export const spokes: SpokeRecord[] = [
  {
    slug: "what-to-bring",
    pillarSlug: "pickup-soccer",
    title: "What to bring to a pickup soccer game",
    metaDescription:
      "The short kit list for pickup soccer: right shoes for the surface, water, shin guards, and both a light and dark shirt. Arrive ten minutes early.",
    quickAnswer:
      "Bring shoes that match the surface, water, shin guards if you want them, and both a light and a dark shirt for splitting teams. On kickr the field is booked and paid in the app, so there’s nothing else to sort out.",
    datePublished: "2026-07-19",
    updated: "2026-07-19",
    anchor: "what to bring to a pickup game",
    sections: [
      {
        heading: "Shoes: match the surface",
        paragraphs: [
          "Check the surface before you pick footwear. Artificial turf wants turf shoes or firm-ground cleats with short studs; indoor courts want flat-soled indoor shoes; grass takes standard firm-ground cleats. Long metal studs on turf are a rolled ankle waiting to happen — and many facilities ban them.",
          "If you only own running shoes, you can still play on turf or indoors. You’ll lose a little grip in the cuts, not your place in the game.",
        ],
      },
      {
        heading: "The rest of the kit",
        paragraphs: [
          "Water — more than you think, especially on summer turf, which plays hotter than the air around it. Shin guards are smart even in casual games; ankles and shins take the most accidental contact in crowded small-sided play.",
          "Bring two shirts, one light and one dark, so teams can split evenly when there are no bibs. It’s the oldest pickup convention there is, and it still saves ten minutes of arguing.",
        ],
      },
      {
        heading: "What you don't need to bring",
        paragraphs: [
          "Cash. A kickr game is paid when you claim your spot — flat price, Apple Pay, refund back the same way if the game doesn’t run. Nobody passes a hat at the sideline.",
          "A ball helps warmups but the game will have one. What actually matters is arriving about ten minutes early: the roster is set, the minimum is met, and the game kicks off on time when people are there for it.",
        ],
      },
    ],
  },
  {
    slug: "how-many-players",
    pillarSlug: "pickup-soccer",
    title: "How many players do you need for pickup soccer?",
    metaDescription:
      "Pickup soccer works from 8 players (4v4) up to 22 (11v11). Small-sided 5v5 and 7v7 are the sweet spots — and why kickr games set a minimum to run.",
    quickAnswer:
      "You can run real pickup soccer with as few as 8 players (4v4). Most games are small-sided — 10 for 5v5, 14 for 7v7 — and every kickr game states its own minimum, so it only runs when enough players have actually committed.",
    datePublished: "2026-07-19",
    updated: "2026-07-19",
    anchor: "how many players pickup soccer needs",
    sections: [
      {
        heading: "The common formats",
        paragraphs: [
          "5v5 needs 10 players and runs on small turf or futsal courts — tight, fast, everyone touches the ball constantly. 7v7 needs 14 and fits a half field, adding real positions without the cardio tax of a full pitch. 11v11 needs 22 and is rare in pickup because gathering that many reliable people is exactly the problem pickup has.",
          "Below those numbers the game changes but doesn’t die: 4v4 with small goals and no keepers is a legitimate, exhausting game at 8 players.",
        ],
      },
      {
        heading: "Why a minimum matters more than a maximum",
        paragraphs: [
          "A 5v5 booked for 10 that gets 6 isn’t a smaller version of the same game — it’s a different, worse one, on a field priced for 10. The minimum is the number where the game is worth everyone’s drive.",
          "That’s why every kickr game states its minimum up front and shows a live roster against it. Hit the bar and the game locks in. Miss it and the game auto-cancels with automatic refunds — nobody plays 3v3 on a field meant for ten, and nobody pays for a game that didn’t happen.",
        ],
      },
      {
        heading: "Subs and the ideal headcount",
        paragraphs: [
          "If the format allows it, one or two players over the minimum is the sweet spot: rolling subs keep the pace honest for a full hour. Twenty over is a mess; that’s two games’ worth of players and one field.",
          "Game sizes on kickr are capped by the host for exactly that reason — when a game is full, it’s full, and the waitlist promotes automatically if someone drops.",
        ],
      },
    ],
  },
];

/** Pillar gate: real prose and at least two substantive sections. */
export function isPublishablePillar(pillar: PillarRecord): boolean {
  return (
    isKebabSlug(pillar.slug) &&
    pillar.title.trim().length > 0 &&
    pillar.quickAnswer.trim().length > 0 &&
    pillar.intro.length >= 1 &&
    pillar.sections.length >= 2 &&
    pillar.metaDescription.trim().length > 0 &&
    pillar.metaDescription.length <= 160
  );
}

export function publishablePillars(
  from: PillarRecord[] = pillars,
): PillarRecord[] {
  return from.filter(isPublishablePillar);
}

/** Spoke gate: substantive sections AND a publishable parent pillar. */
export function isPublishableSpoke(
  spoke: SpokeRecord,
  pillarPool: PillarRecord[] = pillars,
): boolean {
  const parent = publishablePillars(pillarPool).some(
    (p) => p.slug === spoke.pillarSlug,
  );
  return (
    parent &&
    isKebabSlug(spoke.slug) &&
    spoke.title.trim().length > 0 &&
    spoke.quickAnswer.trim().length > 0 &&
    spoke.sections.length >= 2 &&
    spoke.metaDescription.trim().length > 0 &&
    spoke.metaDescription.length <= 160
  );
}

export function publishableSpokes(
  from: SpokeRecord[] = spokes,
  pillarPool: PillarRecord[] = pillars,
): SpokeRecord[] {
  return from.filter((s) => isPublishableSpoke(s, pillarPool));
}

export function spokesOfPillar(
  pillarSlug: string,
  from: SpokeRecord[] = spokes,
  pillarPool: PillarRecord[] = pillars,
): SpokeRecord[] {
  return publishableSpokes(from, pillarPool).filter(
    (s) => s.pillarSlug === pillarSlug,
  );
}
