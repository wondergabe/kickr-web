import {
  serviceClient,
  createConfirmedUser,
  deleteUser,
  type TestUser,
} from "./testClients";

export interface PortalFixture {
  operator: TestUser;
  manager: TestUser;
  host: TestUser;
  /** Facility the manager is assigned to. */
  facilityA: string;
  /** Facility nobody in this fixture manages. */
  facilityB: string;
  cleanup: () => Promise<void>;
}

function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@kickrtest.local`;
}

/**
 * Seeds the portal role-gate fixture on kickr-test (via the service role, so it
 * bypasses RLS): an operator, a manager assigned to Facility A, a plain host, and
 * two facilities. Returns ids/credentials plus a cleanup() that removes everything.
 */
export async function seedPortalFixture(): Promise<PortalFixture> {
  const svc = serviceClient();

  const operator = await createConfirmedUser({ email: uniqueEmail("op") });
  const manager = await createConfirmedUser({ email: uniqueEmail("mgr") });
  const host = await createConfirmedUser({ email: uniqueEmail("host") });

  const insertFacility = async (name: string): Promise<string> => {
    const { data, error } = await svc
      .from("facilities")
      .insert({ name })
      .select("id")
      .single();
    if (error || !data) throw new Error(`seed facility failed: ${error?.message}`);
    return data.id as string;
  };

  const facilityA = await insertFacility("Fixture Facility A");
  const facilityB = await insertFacility("Fixture Facility B");

  const { error: assignErr } = await svc
    .from("facility_managers")
    .insert({ facility_id: facilityA, user_id: manager.id, role: "manager" });
  if (assignErr) throw new Error(`assign manager failed: ${assignErr.message}`);

  const { error: opErr } = await svc
    .from("portal_operators")
    .insert({ user_id: operator.id });
  if (opErr) throw new Error(`seed operator failed: ${opErr.message}`);

  return {
    operator,
    manager,
    host,
    facilityA,
    facilityB,
    cleanup: async () => {
      // Facilities cascade to facility_managers; users cascade to profiles/portal_operators.
      await svc.from("facilities").delete().in("id", [facilityA, facilityB]);
      await Promise.all([
        deleteUser(operator.id),
        deleteUser(manager.id),
        deleteUser(host.id),
      ]);
    },
  };
}
