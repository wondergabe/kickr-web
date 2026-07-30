import { describe, expect, it, vi } from "vitest";
import {
  listPendingHostApplications,
  reviewHostApplication,
} from "./hosts";

type Client = Parameters<typeof listPendingHostApplications>[0];

function fakeClient(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async () => result);
  return { client: { rpc } as unknown as Client, rpc };
}

describe("host application RPC wrappers", () => {
  it("maps pending applications for the operator queue", async () => {
    const { client, rpc } = fakeClient({
      data: [
        {
          application_id: "a1",
          user_id: "u1",
          display_name: "Alex",
          email: "alex@example.com",
          message: "I have organized weekly pickup games for two years.",
          phone: "7205550100",
          city: "Denver",
          postal_code: "80202",
          intended_frequency: "weekly",
          is_adult: true,
          agreed_conduct: true,
          agreed_liability: true,
          status: "pending",
          created_at: "2026-07-30T12:00:00Z",
          reviewed_at: null,
          review_note: null,
        },
      ],
      error: null,
    });

    await expect(listPendingHostApplications(client)).resolves.toEqual([
      {
        id: "a1",
        userId: "u1",
        displayName: "Alex",
        email: "alex@example.com",
        message: "I have organized weekly pickup games for two years.",
        phone: "7205550100",
        city: "Denver",
        postalCode: "80202",
        intendedFrequency: "weekly",
        isAdult: true,
        agreedConduct: true,
        agreedLiability: true,
        status: "pending",
        createdAt: "2026-07-30T12:00:00Z",
        reviewedAt: null,
        reviewNote: null,
      },
    ]);
    expect(rpc).toHaveBeenCalledWith("portal_list_host_applications", {
      p_status: "pending",
    });
  });

  it("passes an explicit operator decision to the review RPC", async () => {
    const { client, rpc } = fakeClient({ data: null, error: null });

    await reviewHostApplication(client, "a1", false, "Need more experience.");

    expect(rpc).toHaveBeenCalledWith("portal_review_host_application", {
      p_application_id: "a1",
      p_approve: false,
      p_note: "Need more experience.",
    });
  });

  it("surfaces database authorization errors", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "Not authorized" },
    });

    await expect(listPendingHostApplications(client)).rejects.toThrow(
      "Not authorized",
    );
  });
});
