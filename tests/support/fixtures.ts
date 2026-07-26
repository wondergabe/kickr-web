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
  /**
   * A CMS operator — deliberately NOT also a portal operator. Since the CMS
   * isolation split (cms-operator-isolation), CMS/SEO write RPCs gate on
   * is_cms_operator(), not is_portal_operator(), so tests exercising those
   * RPCs need this user rather than `operator`. Kept alongside `operator`
   * (rather than merging the two) so no single fixture user ever holds rows
   * in both `portal_operators` and `cms_operators` — that would silently
   * erase the role separation the split exists to enforce.
   */
  cmsOperator: TestUser;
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
  const cmsOperator = await createConfirmedUser({ email: uniqueEmail("cmsop") });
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

  const { error: cmsOpErr } = await svc
    .from("cms_operators")
    .insert({ user_id: cmsOperator.id });
  if (cmsOpErr) throw new Error(`seed cms operator failed: ${cmsOpErr.message}`);

  return {
    operator,
    cmsOperator,
    manager,
    host,
    facilityA,
    facilityB,
    cleanup: async () => {
      // Facilities cascade to facility_managers; users cascade to profiles/portal_operators/cms_operators.
      await svc.from("facilities").delete().in("id", [facilityA, facilityB]);
      await Promise.all([
        deleteUser(operator.id),
        deleteUser(cmsOperator.id),
        deleteUser(manager.id),
        deleteUser(host.id),
      ]);
    },
  };
}

export interface CmsRoleFixture {
  cmsOperator: TestUser;
  portalOperator: TestUser;
  cleanup: () => Promise<void>;
}

/**
 * Seeds one CMS operator and one portal operator — deliberately different users,
 * so tests can prove the two roles are disjoint in both directions.
 */
export async function seedCmsRoleFixture(): Promise<CmsRoleFixture> {
  const svc = serviceClient();

  const cmsOperator = await createConfirmedUser({ email: uniqueEmail("cmsop") });
  const portalOperator = await createConfirmedUser({ email: uniqueEmail("portalop") });

  const { error: cmsErr } = await svc
    .from("cms_operators")
    .insert({ user_id: cmsOperator.id });
  if (cmsErr) throw new Error(`seed cms operator failed: ${cmsErr.message}`);

  const { error: portalErr } = await svc
    .from("portal_operators")
    .insert({ user_id: portalOperator.id });
  if (portalErr) throw new Error(`seed portal operator failed: ${portalErr.message}`);

  return {
    cmsOperator,
    portalOperator,
    cleanup: async () => {
      // seo_page_meta is not user-scoped, so a probe row written by the
      // disjointness test (before the CMS/SEO surface is repointed to
      // is_cms_operator) would otherwise outlive this fixture.
      await svc.from("seo_page_meta").delete().eq("path", "/__role_split_probe");
      // Users cascade to cms_operators / portal_operators.
      await Promise.all([deleteUser(cmsOperator.id), deleteUser(portalOperator.id)]);
    },
  };
}

export interface HostMatchEnv {
  host: TestUser;
  otherHost: TestUser;
  player1: TestUser;
  player2: TestUser;
  facilityId: string;
  fieldId: string;
  /** Creates a fresh open match owned by `host`; returns its id. */
  newMatch: (opts?: { playerCap?: number; minPlayers?: number }) => Promise<string>;
  /** Inserts a confirmed reservation for `player` on `matchId` (service role). */
  addConfirmedReservation: (matchId: string, player: TestUser) => Promise<void>;
  cleanup: () => Promise<void>;
}

/**
 * Seeds the host-match write-path environment on kickr-test: a host, a non-owner
 * host, two players, and a facility+field. `newMatch()` mints a fresh open match
 * (each on its own slot) so write-path tests don't contaminate each other.
 */
export async function seedHostMatchEnv(): Promise<HostMatchEnv> {
  const svc = serviceClient();

  const host = await createConfirmedUser({ email: uniqueEmail("host") });
  const otherHost = await createConfirmedUser({ email: uniqueEmail("host2") });
  const player1 = await createConfirmedUser({ email: uniqueEmail("p1") });
  const player2 = await createConfirmedUser({ email: uniqueEmail("p2") });

  const { data: fac, error: facErr } = await svc
    .from("facilities")
    .insert({ name: "Match Fixture Facility" })
    .select("id")
    .single();
  if (facErr || !fac) throw new Error(`seed facility failed: ${facErr?.message}`);
  const facilityId = fac.id as string;

  const { data: fld, error: fldErr } = await svc
    .from("fields")
    .insert({ facility_id: facilityId, name: "Field 1", size: "11v11" })
    .select("id")
    .single();
  if (fldErr || !fld) throw new Error(`seed field failed: ${fldErr?.message}`);
  const fieldId = fld.id as string;

  let slotSeq = 0;

  const newMatch: HostMatchEnv["newMatch"] = async (opts) => {
    slotSeq += 1;
    const start = new Date(Date.now() + (slotSeq + 1) * 24 * 3600 * 1000);
    const end = new Date(start.getTime() + 90 * 60 * 1000);

    const { data: slot, error: slotErr } = await svc
      .from("slots")
      .insert({
        facility_id: facilityId,
        field_id: fieldId,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        field_size: "11v11",
        base_price: 100,
        status: "claimed",
      })
      .select("id")
      .single();
    if (slotErr || !slot) throw new Error(`seed slot failed: ${slotErr?.message}`);

    const { data: match, error: matchErr } = await svc
      .from("matches")
      .insert({
        slot_id: slot.id,
        host_id: host.id,
        skill_level: "all",
        gender_mix: "coed",
        player_cap: opts?.playerCap ?? 10,
        min_players: opts?.minPlayers ?? 2,
        description: "original",
        status: "open",
      })
      .select("id")
      .single();
    if (matchErr || !match) throw new Error(`seed match failed: ${matchErr?.message}`);
    return match.id as string;
  };

  const addConfirmedReservation: HostMatchEnv["addConfirmedReservation"] = async (
    matchId,
    player,
  ) => {
    const { error } = await svc
      .from("reservations")
      .insert({ match_id: matchId, player_id: player.id, status: "confirmed" });
    if (error) throw new Error(`seed reservation failed: ${error.message}`);
  };

  return {
    host,
    otherHost,
    player1,
    player2,
    facilityId,
    fieldId,
    newMatch,
    addConfirmedReservation,
    cleanup: async () => {
      // Facility cascades slots -> matches -> reservations; users cascade too.
      await svc.from("facilities").delete().eq("id", facilityId);
      await Promise.all([
        deleteUser(host.id),
        deleteUser(otherHost.id),
        deleteUser(player1.id),
        deleteUser(player2.id),
      ]);
    },
  };
}

export interface FacilityMgmtEnv {
  manager: TestUser;
  outsider: TestUser;
  facilityId: string;
  fieldId: string;
  openSlotId: string;
  claimedSlotId: string;
  cleanup: () => Promise<void>;
}

/**
 * Seeds a facility a manager manages, with a field, an open (repriceable) slot,
 * and a claimed slot (which the reprice guard must refuse). Plus an outsider who
 * manages nothing — for the authorization checks.
 */
export async function seedFacilityMgmtEnv(): Promise<FacilityMgmtEnv> {
  const svc = serviceClient();

  const manager = await createConfirmedUser({ email: uniqueEmail("mgr") });
  const outsider = await createConfirmedUser({ email: uniqueEmail("out") });

  const { data: fac, error: facErr } = await svc
    .from("facilities")
    .insert({ name: "Managed Facility" })
    .select("id")
    .single();
  if (facErr || !fac) throw new Error(`seed facility failed: ${facErr?.message}`);
  const facilityId = fac.id;

  const { error: assignErr } = await svc
    .from("facility_managers")
    .insert({ facility_id: facilityId, user_id: manager.id, role: "manager" });
  if (assignErr) throw new Error(`assign manager failed: ${assignErr.message}`);

  const { data: fld, error: fldErr } = await svc
    .from("fields")
    .insert({ facility_id: facilityId, name: "Field 1", size: "11v11", default_price: 100 })
    .select("id")
    .single();
  if (fldErr || !fld) throw new Error(`seed field failed: ${fldErr?.message}`);
  const fieldId = fld.id;

  const makeSlot = async (status: string, dayOffset: number): Promise<string> => {
    const start = new Date(Date.now() + dayOffset * 24 * 3600 * 1000);
    const end = new Date(start.getTime() + 90 * 60 * 1000);
    const { data, error } = await svc
      .from("slots")
      .insert({
        facility_id: facilityId,
        field_id: fieldId,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        field_size: "11v11",
        base_price: 100,
        status,
      })
      .select("id")
      .single();
    if (error || !data) throw new Error(`seed slot failed: ${error?.message}`);
    return data.id;
  };

  const openSlotId = await makeSlot("open", 2);
  const claimedSlotId = await makeSlot("claimed", 3);

  return {
    manager,
    outsider,
    facilityId,
    fieldId,
    openSlotId,
    claimedSlotId,
    cleanup: async () => {
      await svc.from("facilities").delete().eq("id", facilityId);
      await Promise.all([deleteUser(manager.id), deleteUser(outsider.id)]);
    },
  };
}
