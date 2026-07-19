import {
  createClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { requireTestEnv } from "./testEnv";

const clientOpts = {
  auth: { persistSession: false, autoRefreshToken: false },
} as const;

/** Service-role client — bypasses RLS. Test setup/teardown only (never an assertion). */
export function serviceClient(): SupabaseClient {
  const { url, serviceRoleKey } = requireTestEnv();
  return createClient(url, serviceRoleKey, clientOpts);
}

/** Anon client — the same key the browser uses; every read/write goes through RLS. */
export function anonClient(): SupabaseClient {
  const { url, anonKey } = requireTestEnv();
  return createClient(url, anonKey, clientOpts);
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
}

/**
 * Creates a confirmed auth user (via the service role) that can sign in with a
 * password immediately — no email round-trip. Unique email per call.
 */
export async function createConfirmedUser(
  overrides?: Partial<TestUser>,
): Promise<TestUser> {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const email = overrides?.email ?? `mgr-${stamp}@kickrtest.local`;
  const password =
    overrides?.password ?? `Test-${Math.random().toString(36).slice(2)}Aa1!`;

  const { data, error } = await serviceClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error(`createConfirmedUser failed: ${error?.message ?? "no user"}`);
  }
  return { id: data.user.id, email, password };
}

/** Removes a test user (profiles + owned rows cascade via FKs). */
export async function deleteUser(id: string): Promise<void> {
  await serviceClient().auth.admin.deleteUser(id);
}
