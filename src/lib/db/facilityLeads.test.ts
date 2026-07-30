import { describe, expect, it, vi } from "vitest";
import {
  listPendingFacilityLeads,
  reviewFacilityLead,
} from "./facilityLeads";

type Client = Parameters<typeof listPendingFacilityLeads>[0];

function fakeClient(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async () => result);
  return { client: { rpc } as unknown as Client, rpc };
}

describe("facility lead operator RPC wrappers", () => {
  it("maps the private facility-request queue", async () => {
    const { client, rpc } = fakeClient({
      data: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          facility_name: "Wild Cats High",
          contact_name: "Taylor",
          email: "taylor@example.com",
          phone: "555-0100",
          city: "Denver",
          message: "Two indoor fields",
          status: "new",
          source: "getkickr.com",
          created_at: "2026-07-30T11:47:56Z",
          duplicate_submission_count: 2,
          matching_facility_id: null,
          matching_facility_name: null,
        },
      ],
      error: null,
    });

    await expect(listPendingFacilityLeads(client)).resolves.toEqual([
      {
        id: "11111111-1111-4111-8111-111111111111",
        facilityName: "Wild Cats High",
        contactName: "Taylor",
        email: "taylor@example.com",
        phone: "555-0100",
        city: "Denver",
        message: "Two indoor fields",
        status: "new",
        source: "getkickr.com",
        createdAt: "2026-07-30T11:47:56Z",
        duplicateSubmissionCount: 2,
        matchingFacilityId: null,
        matchingFacilityName: null,
      },
    ]);
    expect(rpc).toHaveBeenCalledWith("portal_list_facility_leads");
  });

  it("returns an empty queue for null data and surfaces operator-gate errors", async () => {
    const { client } = fakeClient({ data: null, error: null });
    await expect(listPendingFacilityLeads(client)).resolves.toEqual([]);

    const { client: denied } = fakeClient({
      data: null,
      error: { message: "Not authorized: portal operator required." },
    });
    await expect(listPendingFacilityLeads(denied)).rejects.toThrow(
      /operator required/i,
    );
  });

  it("reviews one lead through the atomic operator RPC", async () => {
    const { client, rpc } = fakeClient({
      data: "22222222-2222-4222-8222-222222222222",
      error: null,
    });

    await expect(
      reviewFacilityLead(
        client,
        "11111111-1111-4111-8111-111111111111",
        true,
        "Verified by phone",
      ),
    ).resolves.toBe("22222222-2222-4222-8222-222222222222");
    expect(rpc).toHaveBeenCalledWith("portal_review_facility_lead", {
      p_lead_id: "11111111-1111-4111-8111-111111111111",
      p_approve: true,
      p_note: "Verified by phone",
    });
  });

  it("supports rejection and rejects malformed RPC results", async () => {
    const rejected = fakeClient({ data: null, error: null });
    await expect(
      reviewFacilityLead(
        rejected.client,
        "11111111-1111-4111-8111-111111111111",
        false,
      ),
    ).resolves.toBeNull();

    const malformed = fakeClient({ data: 42, error: null });
    await expect(
      reviewFacilityLead(
        malformed.client,
        "11111111-1111-4111-8111-111111111111",
        true,
      ),
    ).rejects.toThrow(/facility id/i);
  });
});
