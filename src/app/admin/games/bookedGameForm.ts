import type {
  CreateBookedGameInput,
  CreateBookedVenueInput,
  GameGenderMix,
  GameSkillLevel,
} from "@/lib/db/games";

/*
 * Pure parsing for the kickr-booked publish flow. Every rule here is also
 * enforced by portal_create_booked_game / portal_create_booked_venue — this
 * layer exists so an operator sees the problem without a round trip, not as
 * the security boundary.
 */

export interface CreateBookedGameFormInput {
  facilityId: string;
  localDate: string;
  localStart: string;
  durationMinutes: string;
  fieldSize: string;
  fieldCost: string;
  hostId: string;
  skillLevel: string;
  genderMix: string;
  playerCap: string;
  minPlayers: string;
  description: string;
  idempotencyKey: string;
}

export interface CreateVenueFormInput {
  name: string;
  city: string;
  address: string;
  timezone: string;
}

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const FIELD_SIZE = /^\d{1,2}v\d{1,2}$/;
const SKILL_LEVELS = new Set<GameSkillLevel>(["all", "beginner", "advanced"]);
const GENDER_MIXES = new Set<GameGenderMix>(["coed", "mens", "womens"]);

/** Formats offered in the picker. Any `NvN` value is accepted on submit. */
export const FIELD_SIZES = ["4v4", "5v5", "6v6", "7v7", "8v8", "11v11"];

/** Field rentals are quoted in whole blocks, so these cover the real cases. */
export const DURATION_CHOICES = [
  { minutes: 60, label: "1 hour" },
  { minutes: 75, label: "1 hr 15 min" },
  { minutes: 90, label: "1 hr 30 min" },
  { minutes: 120, label: "2 hours" },
];

/** Timezones a Colorado-first operator actually books in. */
export const TIMEZONE_CHOICES = [
  { value: "America/Denver", label: "Mountain — Denver" },
  { value: "America/Los_Angeles", label: "Pacific — Los Angeles" },
  { value: "America/Chicago", label: "Central — Chicago" },
  { value: "America/New_York", label: "Eastern — New York" },
  { value: "America/Phoenix", label: "Arizona — Phoenix" },
];

/**
 * Reads back the entered date and time as the venue's own wall clock, which is
 * how the field was booked over the phone. Both values are already venue-local,
 * so this only formats them — no timezone conversion happens here or is wanted.
 */
export function formatLocalWindow(
  localDate: string,
  localStart: string,
  durationMinutes: number,
): string | null {
  if (!ISO_DATE.test(localDate) || !CLOCK_TIME.test(localStart)) return null;
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) return null;

  const start = new Date(`${localDate}T${localStart}:00`);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + durationMinutes * 60_000);

  const day = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(start);
  const clock = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day} · ${clock.format(start)} – ${clock.format(end)}`;
}

/**
 * What each player pays, previewed from the field cost. The server owns the
 * real number — this only tells the operator whether the price will land
 * somewhere sane before they publish.
 */
export function estimatedPlayerPrice(
  fieldCost: number,
  minPlayers: number,
): number | null {
  const payingPlayers = minPlayers - 1; // the host's spot is complimentary
  if (!Number.isFinite(fieldCost) || payingPlayers < 1) return null;
  return fieldCost / payingPlayers;
}

export function parseCreateVenueForm(
  input: CreateVenueFormInput,
): ParseResult<CreateBookedVenueInput> {
  const name = input.name.trim();
  const city = input.city.trim();
  const address = input.address.trim();
  const timezone = input.timezone.trim();

  if (!name) return { ok: false, error: "Enter the venue name." };
  if (name.length > 120) {
    return { ok: false, error: "Venue name must be 120 characters or fewer." };
  }
  if (!city) return { ok: false, error: "Enter the city." };
  if (!timezone) return { ok: false, error: "Choose a timezone." };

  return {
    ok: true,
    value: { name, city, address: address || null, timezone },
  };
}

export function parseCreateBookedGameForm(
  input: CreateBookedGameFormInput,
): ParseResult<CreateBookedGameInput> {
  if (!UUID.test(input.facilityId)) {
    return { ok: false, error: "Choose a venue." };
  }
  if (!ISO_DATE.test(input.localDate)) {
    return { ok: false, error: "Choose the game date." };
  }
  if (!CLOCK_TIME.test(input.localStart)) {
    return { ok: false, error: "Choose the kickoff time." };
  }

  const durationMinutes = Number(input.durationMinutes);
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 30 ||
    durationMinutes > 300
  ) {
    return {
      ok: false,
      error: "Game length must be between 30 and 300 minutes.",
    };
  }
  if (!FIELD_SIZE.test(input.fieldSize)) {
    return { ok: false, error: "Choose a valid format, like 5v5." };
  }

  const fieldCost = Number(input.fieldCost);
  if (!Number.isFinite(fieldCost) || fieldCost < 0 || fieldCost > 10000) {
    return { ok: false, error: "Field cost must be between $0 and $10,000." };
  }
  if (!UUID.test(input.hostId)) {
    return { ok: false, error: "Choose an approved host." };
  }
  if (!SKILL_LEVELS.has(input.skillLevel as GameSkillLevel)) {
    return { ok: false, error: "Choose a valid game vibe." };
  }
  if (!GENDER_MIXES.has(input.genderMix as GameGenderMix)) {
    return { ok: false, error: "Choose a valid gender mix." };
  }

  const playerCap = Number(input.playerCap);
  const minPlayers = Number(input.minPlayers);
  if (!Number.isInteger(playerCap) || playerCap < 2 || playerCap > 30) {
    return { ok: false, error: "Player cap must be between 2 and 30." };
  }
  if (!Number.isInteger(minPlayers) || minPlayers < 2) {
    return { ok: false, error: "Minimum players must be at least 2." };
  }
  if (minPlayers > playerCap) {
    return { ok: false, error: "Minimum players cannot exceed the player cap." };
  }
  if (!UUID.test(input.idempotencyKey)) {
    return { ok: false, error: "This request expired. Refresh and try again." };
  }

  const description = input.description.trim();
  if (description.length > 1000) {
    return {
      ok: false,
      error: "Game details must be 1,000 characters or fewer.",
    };
  }

  return {
    ok: true,
    value: {
      facilityId: input.facilityId,
      localDate: input.localDate,
      localStart: input.localStart,
      durationMinutes,
      fieldSize: input.fieldSize,
      fieldCost,
      hostId: input.hostId,
      skillLevel: input.skillLevel as GameSkillLevel,
      genderMix: input.genderMix as GameGenderMix,
      playerCap,
      minPlayers,
      description: description || null,
      idempotencyKey: input.idempotencyKey,
    },
  };
}
