import { beforeEach, describe, expect, it, vi } from "vitest";

const { isOperator, reviewFacilityLead, revalidatePath } = vi.hoisted(() => ({
  isOperator: vi.fn(),
  reviewFacilityLead: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("./data", () => ({
  isOperator: (...args: unknown[]) => isOperator(...args),
  reviewFacilityLead: (...args: unknown[]) => reviewFacilityLead(...args),
  reviewClaim: vi.fn(),
  submitFacilityClaim: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ client: true })),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

import { reviewFacilityLeadAction } from "./actions";

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  data.set("leadId", "11111111-1111-4111-8111-111111111111");
  data.set("decision", "approve");
  data.set("note", "Verified by phone");
  for (const [key, value] of Object.entries(overrides)) data.set(key, value);
  return data;
}

beforeEach(() => vi.clearAllMocks());

describe("reviewFacilityLeadAction", () => {
  it("rejects malformed input before creating a client", async () => {
    await expect(
      reviewFacilityLeadAction({}, form({ leadId: "not-a-uuid" })),
    ).resolves.toEqual({ error: "Missing facility request." });
    expect(isOperator).not.toHaveBeenCalled();
    expect(reviewFacilityLead).not.toHaveBeenCalled();
  });

  it("fails closed when a manager, player, or host calls it directly", async () => {
    isOperator.mockResolvedValue(false);

    await expect(reviewFacilityLeadAction({}, form())).resolves.toEqual({
      error: "Only the kickr operator can review facility requests.",
    });
    expect(reviewFacilityLead).not.toHaveBeenCalled();
  });

  it("approves the request and refreshes only private operator surfaces", async () => {
    isOperator.mockResolvedValue(true);
    reviewFacilityLead.mockResolvedValue(
      "22222222-2222-4222-8222-222222222222",
    );

    await expect(reviewFacilityLeadAction({}, form())).resolves.toEqual({
      ok: true,
      facilityId: "22222222-2222-4222-8222-222222222222",
      message: "Facility approved and added.",
    });
    expect(reviewFacilityLead).toHaveBeenCalledWith(
      { client: true },
      "11111111-1111-4111-8111-111111111111",
      true,
      "Verified by phone",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/admin/claims");
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
  });

  it("rejects a request and surfaces database conflicts", async () => {
    isOperator.mockResolvedValue(true);
    reviewFacilityLead.mockResolvedValueOnce(null);

    await expect(
      reviewFacilityLeadAction({}, form({ decision: "reject", note: "" })),
    ).resolves.toEqual({
      ok: true,
      message: "Facility request declined.",
    });

    reviewFacilityLead.mockRejectedValueOnce(
      new Error("This facility request has already been reviewed."),
    );
    await expect(reviewFacilityLeadAction({}, form())).resolves.toEqual({
      error: "This facility request has already been reviewed.",
    });
  });
});
