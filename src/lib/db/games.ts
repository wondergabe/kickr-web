import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

export interface OpenGameSlot {
  id: string;
  facilityId: string;
  facilityName: string;
  facilityTimezone: string;
  fieldId: string;
  fieldName: string;
  fieldSize: string;
  startTime: string;
  endTime: string;
  /** Facility inventory cost in dollars; the player price is server-calculated. */
  basePrice: number;
}

export async function listOpenGameSlots(
  supabase: Client,
): Promise<OpenGameSlot[]> {
  const { data, error } = await supabase.rpc("portal_list_open_game_slots");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.slot_id,
    facilityId: row.facility_id,
    facilityName: row.facility_name,
    facilityTimezone: row.facility_timezone,
    fieldId: row.field_id,
    fieldName: row.field_name,
    fieldSize: row.field_size,
    startTime: row.start_time,
    endTime: row.end_time,
    basePrice: Number(row.base_price),
  }));
}

export interface ApprovedHost {
  id: string;
  displayName: string | null;
  hostRating: number | null;
  hostedGamesCount: number;
}

export async function listApprovedHosts(
  supabase: Client,
): Promise<ApprovedHost[]> {
  const { data, error } = await supabase.rpc("portal_list_approved_hosts");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.user_id,
    displayName: row.display_name,
    hostRating: row.host_rating === null ? null : Number(row.host_rating),
    hostedGamesCount: row.hosted_games_count,
  }));
}

export interface UpcomingAssignedGame {
  id: string;
  facilityName: string;
  facilityTimezone: string;
  fieldName: string;
  fieldSize: string;
  startTime: string;
  endTime: string;
  hostId: string;
  hostName: string | null;
  skillLevel: string;
  genderMix: string;
  playerCap: number;
  minPlayers: number;
  status: string;
  pricePerPlayerCents: number | null;
}

export async function listUpcomingAssignedGames(
  supabase: Client,
): Promise<UpcomingAssignedGame[]> {
  const { data, error } = await supabase.rpc(
    "portal_list_upcoming_assigned_games",
  );
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.match_id,
    facilityName: row.facility_name,
    facilityTimezone: row.facility_timezone,
    fieldName: row.field_name,
    fieldSize: row.field_size,
    startTime: row.start_time,
    endTime: row.end_time,
    hostId: row.host_id,
    hostName: row.host_name,
    skillLevel: row.skill_level,
    genderMix: row.gender_mix,
    playerCap: row.player_cap,
    minPlayers: row.min_players,
    status: row.status,
    pricePerPlayerCents: row.price_per_player,
  }));
}

export interface UpcomingGame extends UpcomingAssignedGame {
  /** Confirmed players excluding the host — who loses a spot on cancellation. */
  joinedCount: number;
  /** Players holding an unrefunded successful payment — who is owed money. */
  paidCount: number;
  /** True when kickr published this game through the portal. */
  operatorCreated: boolean;
}

/**
 * Every upcoming game, not just the ones published through the portal.
 *
 * `listUpcomingAssignedGames` is sourced from the operator audit table, so it
 * cannot see games that predate the portal tooling — which today is all of
 * them. Operator screens should use this instead.
 */
export async function listUpcomingGames(
  supabase: Client,
): Promise<UpcomingGame[]> {
  const { data, error } = await supabase.rpc("portal_list_upcoming_games");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.match_id,
    facilityName: row.facility_name,
    facilityTimezone: row.facility_timezone,
    fieldName: row.field_name,
    fieldSize: row.field_size,
    startTime: row.start_time,
    endTime: row.end_time,
    hostId: row.host_id,
    hostName: row.host_name,
    skillLevel: row.skill_level,
    genderMix: row.gender_mix,
    playerCap: row.player_cap,
    minPlayers: row.min_players,
    status: row.status,
    pricePerPlayerCents: row.price_per_player,
    joinedCount: row.joined_count,
    paidCount: row.paid_count,
    operatorCreated: row.operator_created,
  }));
}

export interface BookableFacility {
  id: string;
  name: string;
  city: string | null;
  timezone: string;
  /** Format and field cost of the venue's most recent slot, for form prefill. */
  lastFieldSize: string | null;
  lastFieldCost: number | null;
  upcomingGameCount: number;
}

/**
 * Venues kickr books directly on the venue's own system. They have no
 * availability rules and no operator-managed inventory, so a game is published
 * from a date and time rather than from an existing slot.
 */
export async function listBookableFacilities(
  supabase: Client,
): Promise<BookableFacility[]> {
  const { data, error } = await supabase.rpc("portal_list_bookable_facilities");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.facility_id,
    name: row.name,
    city: row.city,
    timezone: row.timezone,
    lastFieldSize: row.last_field_size,
    lastFieldCost:
      row.last_field_cost === null ? null : Number(row.last_field_cost),
    upcomingGameCount: row.upcoming_game_count,
  }));
}

export interface CreateBookedVenueInput {
  name: string;
  city: string;
  address: string | null;
  timezone: string;
}

/** Creates (or re-activates) a kickr-booked venue and returns its id. */
export async function createBookedVenue(
  supabase: Client,
  input: CreateBookedVenueInput,
): Promise<string> {
  const { data, error } = await supabase.rpc("portal_create_booked_venue", {
    p_name: input.name,
    p_city: input.city,
    p_address: input.address ?? "",
    p_timezone: input.timezone,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== "string") {
    throw new Error("The venue was saved, but no venue ID was returned.");
  }
  return data;
}

export type GameSkillLevel = "all" | "beginner" | "advanced";
export type GameGenderMix = "coed" | "mens" | "womens";

export interface CreateBookedGameInput {
  facilityId: string;
  /** Venue-local calendar date, `YYYY-MM-DD`. */
  localDate: string;
  /** Venue-local start, `HH:MM`. The server converts using the venue timezone. */
  localStart: string;
  durationMinutes: number;
  fieldSize: string;
  /** What kickr pays the venue for the field, in dollars. */
  fieldCost: number;
  hostId: string;
  skillLevel: GameSkillLevel;
  genderMix: GameGenderMix;
  playerCap: number;
  minPlayers: number;
  description: string | null;
  idempotencyKey: string;
}

/**
 * Publishes a game at a kickr-booked venue: the field row (created on first
 * use), the slot, the match, the host reservation, and the audit row are all
 * written in one transaction. The player price is derived server-side from the
 * field cost.
 */
export async function createBookedGame(
  supabase: Client,
  input: CreateBookedGameInput,
): Promise<string> {
  const { data, error } = await supabase.rpc("portal_create_booked_game", {
    p_facility_id: input.facilityId,
    p_local_date: input.localDate,
    p_local_start: input.localStart,
    p_duration_minutes: input.durationMinutes,
    p_field_size: input.fieldSize,
    p_field_cost: input.fieldCost,
    p_host_id: input.hostId,
    p_skill_level: input.skillLevel,
    p_gender_mix: input.genderMix,
    p_player_cap: input.playerCap,
    p_min_players: input.minPlayers,
    p_description: input.description ?? "",
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== "string") {
    throw new Error("The game was created, but no match ID was returned.");
  }
  return data;
}

export interface CreateAssignedGameInput {
  slotId: string;
  hostId: string;
  skillLevel: GameSkillLevel;
  genderMix: GameGenderMix;
  playerCap: number;
  minPlayers: number;
  description: string | null;
  idempotencyKey: string;
}

/** Creates the match, host reservation, slot claim, and audit row atomically. */
export async function createAssignedGame(
  supabase: Client,
  input: CreateAssignedGameInput,
): Promise<string> {
  const { data, error } = await supabase.rpc("portal_create_assigned_game", {
    p_slot_id: input.slotId,
    p_host_id: input.hostId,
    p_skill_level: input.skillLevel,
    p_gender_mix: input.genderMix,
    p_player_cap: input.playerCap,
    p_min_players: input.minPlayers,
    p_description: input.description ?? "",
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== "string") {
    throw new Error("The game was created, but no match ID was returned.");
  }
  return data;
}

export interface CancelGameResult {
  /** True when the match is cancelled, including when it already was. */
  cancelled: boolean;
  alreadyCancelled: boolean;
  refundedCount: number;
  /** Refunds Stripe rejected. Non-zero means money still needs a human. */
  failedCount: number;
}

/**
 * Cancels a game through the `cancel-match` Edge Function, which refunds every
 * confirmed payer in full via Stripe BEFORE marking the match cancelled and
 * freeing the slot.
 *
 * Cancelling is the only removal there is, deliberately: deleting a match would
 * orphan its payment ledger rows and break reconciliation. A game nobody paid
 * for cancels just the same, with nothing to refund.
 *
 * The function answers 207 when some refund failed. That is not an error to
 * swallow — `failedCount` is returned so the caller can say so out loud.
 */
export async function cancelGame(
  supabase: Client,
  input: { matchId: string; reason?: string | null },
): Promise<CancelGameResult> {
  // `cancel-match` authorizes the caller itself, from the JWT. Pass the session
  // token explicitly: on the server the client is built per request from
  // cookies, so it does not carry an auth header of its own.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Your session expired. Sign in again.");

  const { data, error } = await supabase.functions.invoke("cancel-match", {
    body: {
      match_id: input.matchId,
      reason: input.reason ?? null,
    },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });

  if (error) {
    // FunctionsHttpError keeps the body — the function's own message is far more
    // useful than "Edge Function returned a non-2xx status code".
    const body = await readFunctionError(error);
    throw new Error(body ?? error.message);
  }

  const payload = (data ?? {}) as {
    cancelled?: boolean;
    alreadyCancelled?: boolean;
    refundedCount?: number;
    failedCount?: number;
    error?: string;
  };
  if (payload.error) throw new Error(payload.error);

  return {
    cancelled: payload.cancelled === true,
    alreadyCancelled: payload.alreadyCancelled === true,
    refundedCount: Number(payload.refundedCount ?? 0),
    failedCount: Number(payload.failedCount ?? 0),
  };
}

async function readFunctionError(error: unknown): Promise<string | null> {
  const response = (error as { context?: unknown })?.context;
  if (!(response instanceof Response)) return null;
  try {
    const body = await response.json();
    const message = (body as { error?: unknown })?.error;
    return typeof message === "string" ? message : null;
  } catch {
    return null;
  }
}
