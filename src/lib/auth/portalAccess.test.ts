import { describe, it, expect, vi } from "vitest";
import { hasPortalAccess } from "./portalAccess";

type RpcResult = { data: unknown; error: { message: string } | null };
type Client = Parameters<typeof hasPortalAccess>[0];

/** Fake Supabase client that answers each RPC by name. */
function fakeClient(answers: Record<string, RpcResult>) {
  const rpc = vi.fn(
    async (name: string) =>
      answers[name] ?? {
        data: null,
        error: { message: `function ${name} does not exist` },
      },
  );
  return { client: { rpc } as unknown as Client, rpc };
}

const NO_PORTAL_ROW: Record<string, RpcResult> = {
  is_portal_admin: { data: false, error: null },
  my_facility_claim: { data: [], error: null },
};

/** An account created in the iOS app: no role tag, just a player profile. */
const playerAccount = { user_metadata: { display_name: "Sam" } };
/** An account created on the portal's sign-up form. */
const webManagerAccount = { user_metadata: { role: "manager" } };

describe("hasPortalAccess", () => {
  it("lets a portal sign-up in without asking the database", async () => {
    const { client, rpc } = fakeClient(NO_PORTAL_ROW);
    expect(await hasPortalAccess(client, webManagerAccount)).toBe(true);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("lets an app account in once it manages a facility — same email, both surfaces", async () => {
    const { client } = fakeClient({
      ...NO_PORTAL_ROW,
      is_portal_admin: { data: true, error: null },
    });
    expect(await hasPortalAccess(client, playerAccount)).toBe(true);
  });

  it("lets an app account in while its facility claim is under review", async () => {
    const { client } = fakeClient({
      ...NO_PORTAL_ROW,
      my_facility_claim: { data: [{ id: "c1", status: "pending" }], error: null },
    });
    expect(await hasPortalAccess(client, playerAccount)).toBe(true);
  });

  it("keeps a player-only account out", async () => {
    const { client } = fakeClient(NO_PORTAL_ROW);
    expect(await hasPortalAccess(client, playerAccount)).toBe(false);
  });

  it("keeps an account with no metadata at all out", async () => {
    const { client } = fakeClient(NO_PORTAL_ROW);
    expect(await hasPortalAccess(client, {})).toBe(false);
  });

  it("keeps a missing user out", async () => {
    const { client } = fakeClient(NO_PORTAL_ROW);
    expect(await hasPortalAccess(client, null)).toBe(false);
  });

  it("reads a missing claims function as 'no claim', not as an error", async () => {
    // Prod hasn't been promoted yet, so my_facility_claim may not exist there.
    const { client } = fakeClient({ is_portal_admin: { data: false, error: null } });
    await expect(hasPortalAccess(client, playerAccount)).resolves.toBe(false);
  });
});
