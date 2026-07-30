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

export type GameSkillLevel = "all" | "beginner" | "advanced";
export type GameGenderMix = "coed" | "mens" | "womens";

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
