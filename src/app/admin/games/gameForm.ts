import type {
  CreateAssignedGameInput,
  GameGenderMix,
  GameSkillLevel,
} from "@/lib/db/games";

export interface CreateGameFormInput {
  slotId: string;
  hostId: string;
  skillLevel: string;
  genderMix: string;
  playerCap: string;
  minPlayers: string;
  description: string;
  idempotencyKey: string;
}

type ParseResult =
  | { ok: true; value: CreateAssignedGameInput }
  | { ok: false; error: string };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SKILL_LEVELS = new Set<GameSkillLevel>(["all", "beginner", "advanced"]);
const GENDER_MIXES = new Set<GameGenderMix>(["coed", "mens", "womens"]);

export function recommendedRoster(fieldSize: string): {
  playerCap: number;
  minPlayers: number;
} {
  const teamSize = Number.parseInt(fieldSize.match(/(\d+)\s*v/i)?.[1] ?? "", 10);
  const playerCap = Number.isInteger(teamSize)
    ? Math.min(Math.max(teamSize * 2, 2), 30)
    : 12;
  return { playerCap, minPlayers: Math.max(2, playerCap - 2) };
}

export function parseCreateGameForm(
  input: CreateGameFormInput,
): ParseResult {
  if (!UUID.test(input.slotId)) {
    return { ok: false, error: "Choose an available game slot." };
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
    return {
      ok: false,
      error: "Minimum players cannot exceed the player cap.",
    };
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
      slotId: input.slotId,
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
