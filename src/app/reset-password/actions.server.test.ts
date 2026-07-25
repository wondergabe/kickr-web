import { describe, it, expect, vi, beforeEach } from "vitest";

// Stub Supabase, the portal/player rule, and Next's redirect so these stay pure
// logic assertions. The rule itself is covered by lib/auth/portalAccess.test.ts.
const getUser = vi.fn();
const updateUser = vi.fn();
const signOut = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { getUser, updateUser, signOut } })),
}));

const hasPortalAccess = vi.fn();
vi.mock("@/lib/auth/portalAccess", () => ({
  hasPortalAccess: (...args: unknown[]) => hasPortalAccess(...args),
}));

const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

import { updatePassword } from "./actions";

const GOOD_PASSWORD = "Str0ng!Passw0rd";

function form(password: string): FormData {
  const fd = new FormData();
  fd.set("password", password);
  fd.set("confirm", password);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  updateUser.mockResolvedValue({ error: null });
  hasPortalAccess.mockResolvedValue(true);
});

describe("updatePassword (recovery lands in the portal only for facility accounts)", () => {
  it("sends a facility manager into the portal", async () => {
    await expect(updatePassword({}, form(GOOD_PASSWORD))).rejects.toThrow(
      "REDIRECT:/admin",
    );
    expect(signOut).not.toHaveBeenCalled();
  });

  it("changes a player's password but does not leave them signed into the portal", async () => {
    hasPortalAccess.mockResolvedValue(false);
    await expect(updatePassword({}, form(GOOD_PASSWORD))).rejects.toThrow(
      "REDIRECT:/login?player=1",
    );
    expect(updateUser).toHaveBeenCalledWith({ password: GOOD_PASSWORD });
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
