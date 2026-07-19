import { describe, it, expect, afterEach } from "vitest";
import {
  anonClient,
  createConfirmedUser,
  deleteUser,
  type TestUser,
} from "../support/testClients";

// Runs only when the service_role key is present (locally via .env.test, or in CI
// once the secret is wired). Skipped — not failed — otherwise.
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("real sign-in against kickr-test (A2/A3)", () => {
  let user: TestUser | null = null;

  afterEach(async () => {
    if (user) {
      await deleteUser(user.id);
      user = null;
    }
  });

  it("signs a real user in with correct credentials and returns a session", async () => {
    user = await createConfirmedUser();
    const { data, error } = await anonClient().auth.signInWithPassword({
      email: user.email,
      password: user.password,
    });
    expect(error).toBeNull();
    expect(data.session).not.toBeNull();
    expect(data.session?.access_token).toBeTruthy();
    expect(data.user?.id).toBe(user.id);
  }, 30000);

  it("rejects a wrong password — no session (A3)", async () => {
    user = await createConfirmedUser();
    const { data, error } = await anonClient().auth.signInWithPassword({
      email: user.email,
      password: "definitely-not-the-password",
    });
    expect(error).not.toBeNull();
    expect(data.session).toBeNull();
  }, 30000);

  it("rejects an unknown email the SAME way — no account enumeration (A3)", async () => {
    const { data, error } = await anonClient().auth.signInWithPassword({
      email: `nobody-${Date.now()}@kickrtest.local`,
      password: "whatever",
    });
    expect(error).not.toBeNull();
    expect(data.session).toBeNull();
    // Supabase returns the identical generic message for both failure modes.
    expect(error?.message).toMatch(/invalid login credentials/i);
  }, 30000);
});
