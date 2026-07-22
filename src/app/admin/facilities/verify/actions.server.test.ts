import { describe, it, expect, vi, beforeEach } from "vitest";

const verifyFacility = vi.fn();
const updateFacilityMetadata = vi.fn();
vi.mock("@/lib/db/facilities", () => ({
  verifyFacility: (...args: unknown[]) => verifyFacility(...args),
  updateFacilityMetadata: (...args: unknown[]) => updateFacilityMetadata(...args),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { verifyFacilityAction, updateFacilityMetadataAction } from "./actions";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => vi.clearAllMocks());

describe("verifyFacilityAction", () => {
  it("missing facilityId returns error without calling db", async () => {
    const res = await verifyFacilityAction({}, form({ verified: "true" }));
    expect(res.error).toBeTruthy();
    expect(verifyFacility).not.toHaveBeenCalled();
  });

  it("success forwards parsed args and returns ok", async () => {
    verifyFacility.mockResolvedValue(undefined);
    const res = await verifyFacilityAction(
      {},
      form({ facilityId: "f1", verified: "true" }),
    );
    expect(verifyFacility).toHaveBeenCalledWith(expect.anything(), "f1", true);
    expect(res.ok).toBe(true);
  });

  it("surfaces the DB message on failure", async () => {
    verifyFacility.mockRejectedValue(new Error("nope"));
    const res = await verifyFacilityAction(
      {},
      form({ facilityId: "f1", verified: "true" }),
    );
    expect(res.error).toBe("nope");
  });
});

describe("updateFacilityMetadataAction", () => {
  it("missing facilityId returns error without calling db", async () => {
    const res = await updateFacilityMetadataAction({}, form({ name: "N" }));
    expect(res.error).toBeTruthy();
    expect(updateFacilityMetadata).not.toHaveBeenCalled();
  });

  it("blank name returns error without db", async () => {
    const res = await updateFacilityMetadataAction(
      {},
      form({ facilityId: "f1", name: "  " }),
    );
    expect(res.error).toBeTruthy();
    expect(updateFacilityMetadata).not.toHaveBeenCalled();
  });

  it("non-numeric tier returns error without db", async () => {
    const res = await updateFacilityMetadataAction(
      {},
      form({ facilityId: "f1", name: "N", tier: "abc" }),
    );
    expect(res.error).toBeTruthy();
    expect(updateFacilityMetadata).not.toHaveBeenCalled();
  });

  it("db rejection surfaces the message", async () => {
    updateFacilityMetadata.mockRejectedValue(new Error("nope"));
    const res = await updateFacilityMetadataAction(
      {},
      form({ facilityId: "f1", name: "N" }),
    );
    expect(res.error).toBe("nope");
  });

  it("parses offerings (newline-split, trimmed, blanks dropped) and tier, then returns ok", async () => {
    updateFacilityMetadata.mockResolvedValue(undefined);
    const res = await updateFacilityMetadataAction(
      {},
      form({
        facilityId: "f1",
        name: "Field House",
        address: "123 Main St",
        city: "Provo",
        zip: "84601",
        facilityType: "indoor turf",
        tier: "2",
        offerings: "Pickup\nLeagues\n\n  Tournaments  \n",
      }),
    );
    expect(updateFacilityMetadata).toHaveBeenCalledWith(expect.anything(), {
      facilityId: "f1",
      name: "Field House",
      address: "123 Main St",
      city: "Provo",
      zip: "84601",
      facilityType: "indoor turf",
      tier: 2,
      offerings: ["Pickup", "Leagues", "Tournaments"],
    });
    expect(res.ok).toBe(true);
  });

  it("blank optional fields are saved as null, not empty strings", async () => {
    updateFacilityMetadata.mockResolvedValue(undefined);
    await updateFacilityMetadataAction(
      {},
      form({ facilityId: "f1", name: "Field House" }),
    );
    expect(updateFacilityMetadata).toHaveBeenCalledWith(expect.anything(), {
      facilityId: "f1",
      name: "Field House",
      address: null,
      city: null,
      zip: null,
      facilityType: null,
      tier: null,
      offerings: [],
    });
  });
});
