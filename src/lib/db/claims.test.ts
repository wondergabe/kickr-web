import { describe, it, expect, vi } from "vitest";
import {
  listClaimableFacilities,
  getMyClaim,
  submitFacilityClaim,
  isOperator,
  listPendingClaims,
  reviewClaim,
  type FacilityClaim,
} from "./claims";

type Arg = Parameters<typeof getMyClaim>[0];

function fakeClient(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async () => result);
  return { client: { rpc } as unknown as Arg, rpc };
}

/** A full snake_case row as the claim RPCs return it. */
const RAW_CLAIM = {
  id: "c1",
  facility_id: "f1",
  facility_name: "Peak Indoor",
  facility_city: "Denver",
  user_id: "u1",
  claimant_name: "Casey",
  claimant_role: "Owner",
  contact_email: "casey@example.com",
  contact_phone: "555-0100",
  message: "I run this place.",
  status: "pending",
  created_at: "2026-07-20T12:00:00+00:00",
  reviewed_at: null,
  review_note: null,
};

const MAPPED_CLAIM: FacilityClaim = {
  id: "c1",
  facilityId: "f1",
  facilityName: "Peak Indoor",
  facilityCity: "Denver",
  userId: "u1",
  claimantName: "Casey",
  claimantRole: "Owner",
  contactEmail: "casey@example.com",
  contactPhone: "555-0100",
  message: "I run this place.",
  status: "pending",
  createdAt: "2026-07-20T12:00:00+00:00",
  reviewedAt: null,
  reviewNote: null,
};

describe("getMyClaim", () => {
  it("maps the snake_case RPC row to the camelCase FacilityClaim", async () => {
    const { client } = fakeClient({ data: [RAW_CLAIM], error: null });
    expect(await getMyClaim(client)).toEqual(MAPPED_CLAIM);
  });

  it("returns null when the user has no claim", async () => {
    const { client } = fakeClient({ data: [], error: null });
    expect(await getMyClaim(client)).toBeNull();
    const { client: nullData } = fakeClient({ data: null, error: null });
    expect(await getMyClaim(nullData)).toBeNull();
  });

  it("coalesces nullable contact fields to '' and keeps truly-nullable fields null", async () => {
    const row = {
      ...RAW_CLAIM,
      facility_city: null,
      contact_email: null,
      contact_phone: null,
      message: null,
    };
    const { client } = fakeClient({ data: [row], error: null });
    const claim = await getMyClaim(client);
    expect(claim?.contactEmail).toBe("");
    expect(claim?.contactPhone).toBe("");
    expect(claim?.facilityCity).toBeNull();
    expect(claim?.message).toBeNull();
  });

  it("throws with a clear message when the RPC errors", async () => {
    const { client } = fakeClient({ data: null, error: { message: "boom" } });
    await expect(getMyClaim(client)).rejects.toThrow(/boom/);
  });
});

describe("listPendingClaims", () => {
  it("maps every row and preserves review fields", async () => {
    const reviewed = {
      ...RAW_CLAIM,
      id: "c2",
      reviewed_at: "2026-07-21T09:00:00+00:00",
      review_note: "ok",
    };
    const { client } = fakeClient({ data: [RAW_CLAIM, reviewed], error: null });
    const claims = await listPendingClaims(client);
    expect(claims).toHaveLength(2);
    expect(claims[0]).toEqual(MAPPED_CLAIM);
    expect(claims[1].reviewedAt).toBe("2026-07-21T09:00:00+00:00");
    expect(claims[1].reviewNote).toBe("ok");
  });

  it("returns [] when the RPC returns null", async () => {
    const { client } = fakeClient({ data: null, error: null });
    expect(await listPendingClaims(client)).toEqual([]);
  });

  it("throws the DB message on error (operator gate raises)", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "Not authorized: only the operator can view the claims queue." },
    });
    await expect(listPendingClaims(client)).rejects.toThrow(/not authorized/i);
  });
});

describe("listClaimableFacilities", () => {
  it("maps already_claimed to alreadyClaimed", async () => {
    const rows = [
      { id: "f1", name: "A", city: "Denver", address: "1 Main", already_claimed: true },
      { id: "f2", name: "B", city: null, address: null, already_claimed: false },
    ];
    const { client } = fakeClient({ data: rows, error: null });
    expect(await listClaimableFacilities(client)).toEqual([
      { id: "f1", name: "A", city: "Denver", address: "1 Main", alreadyClaimed: true },
      { id: "f2", name: "B", city: null, address: null, alreadyClaimed: false },
    ]);
  });

  it("passes the trimmed query through to the RPC (and omits it when blank)", async () => {
    const { client, rpc } = fakeClient({ data: [], error: null });
    await listClaimableFacilities(client, "  kick  ");
    expect(rpc).toHaveBeenLastCalledWith("list_claimable_facilities", {
      p_query: "kick",
    });
    await listClaimableFacilities(client, "   ");
    expect(rpc).toHaveBeenLastCalledWith("list_claimable_facilities", {});
  });

  it("throws with a clear message when the RPC errors", async () => {
    const { client } = fakeClient({ data: null, error: { message: "boom" } });
    await expect(listClaimableFacilities(client)).rejects.toThrow(/boom/);
  });
});

describe("isOperator", () => {
  it("is true only when the RPC affirms", async () => {
    const { client: yes } = fakeClient({ data: true, error: null });
    expect(await isOperator(yes)).toBe(true);
    const { client: no } = fakeClient({ data: false, error: null });
    expect(await isOperator(no)).toBe(false);
  });

  it("fails closed: errors and null data mean false", async () => {
    const { client: err } = fakeClient({ data: null, error: { message: "x" } });
    expect(await isOperator(err)).toBe(false);
    const { client: empty } = fakeClient({ data: null, error: null });
    expect(await isOperator(empty)).toBe(false);
  });
});

describe("submitFacilityClaim", () => {
  const input = {
    facilityId: "f1",
    claimantName: "Casey",
    claimantRole: "Owner",
    contactEmail: "casey@example.com",
    contactPhone: "555-0100",
    message: "hi",
  };

  it("maps the input onto the RPC's p_* args", async () => {
    const { client, rpc } = fakeClient({ data: "c1", error: null });
    await submitFacilityClaim(client, input);
    expect(rpc).toHaveBeenCalledWith("submit_facility_claim", {
      p_facility_id: "f1",
      p_name: "Casey",
      p_role: "Owner",
      p_email: "casey@example.com",
      p_phone: "555-0100",
      p_message: "hi",
    });
  });

  it("throws the DB's message verbatim on violation (the UI surfaces it)", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "You already have a pending claim. Wait for it to be reviewed before submitting another." },
    });
    await expect(submitFacilityClaim(client, input)).rejects.toThrow(
      "You already have a pending claim. Wait for it to be reviewed before submitting another.",
    );
  });
});

describe("reviewClaim", () => {
  it("passes the note through, omitting it when not given", async () => {
    const { client, rpc } = fakeClient({ data: null, error: null });
    await reviewClaim(client, "c1", true, "Welcome");
    expect(rpc).toHaveBeenLastCalledWith("review_facility_claim", {
      p_claim_id: "c1",
      p_approve: true,
      p_note: "Welcome",
    });
    await reviewClaim(client, "c1", false);
    expect(rpc).toHaveBeenLastCalledWith("review_facility_claim", {
      p_claim_id: "c1",
      p_approve: false,
    });
  });

  it("throws the DB's message verbatim on violation", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "This claim has already been reviewed." },
    });
    await expect(reviewClaim(client, "c1", true)).rejects.toThrow(
      "This claim has already been reviewed.",
    );
  });
});
