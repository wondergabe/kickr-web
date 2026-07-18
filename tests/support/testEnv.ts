/**
 * Test-environment guardrails for the DB-integration suite.
 *
 * Every test that touches a real Supabase project MUST route its URL through
 * `assertNotProd` so the suite can never point at production (PRD G2 / decision D2).
 * The prod project ref is hard-coded here as a refusal check.
 */

/** Production Supabase project ref — tests must NEVER run against this. */
export const PROD_PROJECT_REF = "xrduhifwueagtlwibhme";

/** The kickr-test project ref — the only project the suite is allowed to hit. */
export const TEST_PROJECT_REF = "drcysaebqkelijbpxtln";

/**
 * Returns `url` unchanged if it is safe to test against; throws otherwise.
 * Refuses an empty URL or any URL containing the prod project ref.
 */
export function assertNotProd(url: string | undefined | null): string {
  if (!url) {
    throw new Error(
      "SUPABASE_TEST_URL is not set. Copy .env.test.example to .env.test and fill it in.",
    );
  }
  if (url.includes(PROD_PROJECT_REF)) {
    throw new Error(
      `Refusing to run tests against PRODUCTION (project ${PROD_PROJECT_REF}). ` +
        `The test suite may only target kickr-test (${TEST_PROJECT_REF}).`,
    );
  }
  return url;
}

export interface TestEnv {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
}

/**
 * Reads and validates the DB-integration test environment from process.env.
 * Throws (failing the suite loudly) if anything is missing or points at prod.
 */
export function requireTestEnv(
  env: Record<string, string | undefined> = process.env,
): TestEnv {
  const url = assertNotProd(env.SUPABASE_TEST_URL);
  const anonKey = env.SUPABASE_TEST_ANON_KEY;
  const serviceRoleKey = env.SUPABASE_TEST_SERVICE_ROLE_KEY;
  if (!anonKey) throw new Error("SUPABASE_TEST_ANON_KEY is not set.");
  if (!serviceRoleKey) throw new Error("SUPABASE_TEST_SERVICE_ROLE_KEY is not set.");
  return { url, anonKey, serviceRoleKey };
}
