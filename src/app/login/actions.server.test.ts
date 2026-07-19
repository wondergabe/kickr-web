import { describe, it, expect, vi, beforeEach } from "vitest";

// Stub the Supabase server client and Next's redirect so these are pure logic
// assertions — no network, no cookies, no service_role key. (The real
// credentials -> real session path is covered by an integration test that runs
// against kickr-test once the service_role key is provided.)
const signInWithPassword = vi.fn();
const signOut = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { signInWithPassword, signOut } })),
}));

// redirect() normally throws to halt execution; mimic that so we can assert the target.
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

import { login, logout } from "./actions";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("login (A3/A6 — non-enumerating, no credential leak)", () => {
  it("returns a generic message for a wrong password", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const res = await login(
      {},
      form({ email: "manager@venue.com", password: "wrong", returnTo: "/admin" }),
    );
    expect(res).toEqual({ error: "Invalid email or password." });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("returns the SAME message for an unknown email (no account enumeration)", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const res = await login(
      {},
      form({ email: "nobody@nowhere.com", password: "anything", returnTo: "/admin" }),
    );
    expect(res).toEqual({ error: "Invalid email or password." });
  });

  it("never echoes the submitted password back in the response", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const res = await login(
      {},
      form({ email: "m@v.com", password: "SuperSecret123!", returnTo: "/admin" }),
    );
    expect(JSON.stringify(res)).not.toContain("SuperSecret123!");
  });
});

describe("login (A2 — successful sign-in)", () => {
  it("signs in and redirects to the returnTo path", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      login(
        {},
        form({ email: "m@v.com", password: "good", returnTo: "/admin/facilities" }),
      ),
    ).rejects.toThrow("REDIRECT:/admin/facilities");
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "m@v.com",
      password: "good",
    });
  });

  it("ignores an off-site returnTo and lands on /admin", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      login({}, form({ email: "m@v.com", password: "good", returnTo: "https://evil.com" })),
    ).rejects.toThrow("REDIRECT:/admin");
  });

  it("requires both fields before calling Supabase", async () => {
    const res = await login({}, form({ email: "", password: "", returnTo: "/admin" }));
    expect(res).toEqual({ error: "Enter your email and password." });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });
});

describe("logout (A4)", () => {
  it("signs out and redirects to /login", async () => {
    signOut.mockResolvedValue({ error: null });
    await expect(logout()).rejects.toThrow("REDIRECT:/login");
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
