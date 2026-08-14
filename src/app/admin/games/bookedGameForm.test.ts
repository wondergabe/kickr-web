import { describe, expect, it } from "vitest";
import {
  estimatedPlayerPrice,
  formatLocalWindow,
  parseCreateBookedGameForm,
  parseCreateVenueForm,
  type CreateBookedGameFormInput,
  type CreateVenueFormInput,
} from "./bookedGameForm";

function validGame(
  overrides: Partial<CreateBookedGameFormInput> = {},
): CreateBookedGameFormInput {
  return {
    facilityId: "11111111-1111-4111-8111-111111111111",
    localDate: "2026-09-04",
    localStart: "19:30",
    durationMinutes: "60",
    fieldSize: "5v5",
    fieldCost: "210",
    hostId: "22222222-2222-4222-8222-222222222222",
    skillLevel: "all",
    genderMix: "coed",
    playerCap: "10",
    minPlayers: "8",
    description: "  Turf shoes.  ",
    idempotencyKey: "33333333-3333-4333-8333-333333333333",
    ...overrides,
  };
}

function validVenue(
  overrides: Partial<CreateVenueFormInput> = {},
): CreateVenueFormInput {
  return {
    name: "  TOCA Foothills  ",
    city: " Lakewood ",
    address: "  ",
    timezone: "America/Denver",
    ...overrides,
  };
}

describe("parseCreateBookedGameForm", () => {
  it("normalizes a complete submission", () => {
    const parsed = parseCreateBookedGameForm(validGame());

    expect(parsed).toEqual({
      ok: true,
      value: expect.objectContaining({
        localDate: "2026-09-04",
        localStart: "19:30",
        durationMinutes: 60,
        fieldCost: 210,
        playerCap: 10,
        minPlayers: 8,
        description: "Turf shoes.",
      }),
    });
  });

  it("treats blank details as absent rather than an empty string", () => {
    const parsed = parseCreateBookedGameForm(validGame({ description: "   " }));
    expect(parsed.ok && parsed.value.description).toBeNull();
  });

  it("accepts a free field", () => {
    const parsed = parseCreateBookedGameForm(validGame({ fieldCost: "0" }));
    expect(parsed.ok && parsed.value.fieldCost).toBe(0);
  });

  it.each([
    ["a missing venue", { facilityId: "" }, "Choose a venue."],
    ["a missing date", { localDate: "" }, "Choose the game date."],
    ["a US-style date", { localDate: "09/04/2026" }, "Choose the game date."],
    ["a missing kickoff", { localStart: "" }, "Choose the kickoff time."],
    ["a 24th hour", { localStart: "24:00" }, "Choose the kickoff time."],
    [
      "a too-short game",
      { durationMinutes: "20" },
      "Game length must be between 30 and 300 minutes.",
    ],
    [
      "a prose format",
      { fieldSize: "five a side" },
      "Choose a valid format, like 5v5.",
    ],
    [
      "a negative field cost",
      { fieldCost: "-1" },
      "Field cost must be between $0 and $10,000.",
    ],
    [
      "a non-numeric field cost",
      { fieldCost: "two hundred" },
      "Field cost must be between $0 and $10,000.",
    ],
    ["a missing host", { hostId: "" }, "Choose an approved host."],
    [
      "a minimum above the cap",
      { minPlayers: "12" },
      "Minimum players cannot exceed the player cap.",
    ],
    [
      "a stale request key",
      { idempotencyKey: "not-a-uuid" },
      "This request expired. Refresh and try again.",
    ],
  ])("rejects %s", (_case, overrides, error) => {
    expect(parseCreateBookedGameForm(validGame(overrides))).toEqual({
      ok: false,
      error,
    });
  });

  it("rejects details longer than the column allows", () => {
    const parsed = parseCreateBookedGameForm(
      validGame({ description: "x".repeat(1001) }),
    );
    expect(parsed).toEqual({
      ok: false,
      error: "Game details must be 1,000 characters or fewer.",
    });
  });
});

describe("parseCreateVenueForm", () => {
  it("trims the venue and drops an empty address", () => {
    expect(parseCreateVenueForm(validVenue())).toEqual({
      ok: true,
      value: {
        name: "TOCA Foothills",
        city: "Lakewood",
        address: null,
        timezone: "America/Denver",
      },
    });
  });

  it.each([
    ["a blank name", { name: "  " }, "Enter the venue name."],
    ["a blank city", { city: "" }, "Enter the city."],
    ["a blank timezone", { timezone: "" }, "Choose a timezone."],
  ])("rejects %s", (_case, overrides, error) => {
    expect(parseCreateVenueForm(validVenue(overrides))).toEqual({
      ok: false,
      error,
    });
  });
});

describe("estimatedPlayerPrice", () => {
  it("spreads the field cost over the paying players only", () => {
    // The host's spot is complimentary, so 8 minimum means 7 payers.
    expect(estimatedPlayerPrice(210, 8)).toBeCloseTo(30);
  });

  it("has no estimate when the host would be the only attendee", () => {
    expect(estimatedPlayerPrice(210, 1)).toBeNull();
  });

  it("has no estimate before a cost is entered", () => {
    expect(estimatedPlayerPrice(Number.NaN, 8)).toBeNull();
  });
});

describe("formatLocalWindow", () => {
  it("reads back the entered wall clock, not a converted one", () => {
    expect(formatLocalWindow("2026-09-04", "19:30", 60)).toBe(
      "Fri, Sep 4 · 7:30 PM – 8:30 PM",
    );
  });

  it("rolls a late kickoff past midnight", () => {
    expect(formatLocalWindow("2026-09-04", "23:30", 90)).toBe(
      "Fri, Sep 4 · 11:30 PM – 1:00 AM",
    );
  });

  it("shows nothing until both the date and kickoff are set", () => {
    expect(formatLocalWindow("", "19:30", 60)).toBeNull();
    expect(formatLocalWindow("2026-09-04", "", 60)).toBeNull();
  });
});
