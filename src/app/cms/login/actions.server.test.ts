import { describe, it, expect, vi, beforeEach } from "vitest";

// Stub the Supabase server client and Next's redirect so these are pure logic
// assertions — no network, no cookies, no service_role key. Mirrors
// src/app/login/actions.server.test.ts.
const signInWithPassword = vi.fn();
const signOut = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { signInWithPassword, signOut } })),
}));

// The operator rule itself is unit-tested in lib/db/cmsOperator.test.ts; here
// we only care that login honors its answer.
const isCmsOperator = vi.fn();
vi.mock("@/lib/db/cmsOperator", () => ({
  isCmsOperator: (...args: unknown[]) => isCmsOperator(...args),
}));

// redirect() normally throws to halt execution; mimic that so we can assert the target.
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

import { login } from "./actions";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const operatorUser = { id: "u1", user_metadata: {} };

beforeEach(() => {
  vi.clearAllMocks();
  isCmsOperator.mockResolvedValue(true);
});

describe("login (non-enumerating, no credential leak)", () => {
  it("returns a generic message for a wrong password", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const state = await login({}, form({ email: "a@b.c", password: "wrong" }));
    expect(state.error).toBe("Invalid email or password.");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("returns the SAME message for an unknown email (no account enumeration)", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const state = await login(
      {},
      form({ email: "nobody@nowhere.com", password: "anything" }),
    );
    expect(state.error).toBe("Invalid email or password.");
  });

  it("signs out and returns a generic error for a non-CMS-operator", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: operatorUser },
      error: null,
    });
    isCmsOperator.mockResolvedValue(false);
    const state = await login({}, form({ email: "a@b.c", password: "pw" }));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(state.error).toBe("Invalid email or password.");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("never echoes the submitted password back in the response", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const state = await login(
      {},
      form({ email: "a@b.c", password: "SuperSecret123!" }),
    );
    expect(JSON.stringify(state)).not.toContain("SuperSecret123!");
  });
});

describe("login (successful sign-in)", () => {
  it("signs in and redirects to the returnTo path", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: operatorUser },
      error: null,
    });
    await expect(
      login({}, form({ email: "a@b.c", password: "good", returnTo: "/cms/new" })),
    ).rejects.toThrow("REDIRECT:/cms/new");
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.c",
      password: "good",
    });
    expect(signOut).not.toHaveBeenCalled();
  });

  it("ignores an off-site returnTo and lands on /cms", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: operatorUser },
      error: null,
    });
    await expect(
      login({}, form({ email: "a@b.c", password: "good", returnTo: "https://evil.com" })),
    ).rejects.toThrow("REDIRECT:/cms");
  });

  it("falls back to /cms (not /admin) when returnTo is missing", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: operatorUser },
      error: null,
    });
    await expect(
      login({}, form({ email: "a@b.c", password: "good" })),
    ).rejects.toThrow("REDIRECT:/cms");
  });

  it("requires both fields before calling Supabase", async () => {
    const state = await login({}, form({ email: "", password: "" }));
    expect(state.error).toBe("Enter your email and password.");
    expect(signInWithPassword).not.toHaveBeenCalled();
  });
});
