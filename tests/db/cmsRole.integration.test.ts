import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { seedCmsRoleFixture, type CmsRoleFixture } from "../support/fixtures";
import { signedInClient, anonClient } from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("is_cms_operator against kickr-test", () => {
  let fx: CmsRoleFixture;

  beforeAll(async () => {
    fx = await seedCmsRoleFixture();
  }, 60000);

  afterAll(async () => {
    await fx?.cleanup();
  }, 60000);

  it("is true for a user with a cms_operators row", async () => {
    const cms = await signedInClient(fx.cmsOperator);
    expect((await cms.rpc("is_cms_operator")).data).toBe(true);
  });

  it("is false for a portal operator who is not a CMS operator", async () => {
    const portal = await signedInClient(fx.portalOperator);
    expect((await portal.rpc("is_cms_operator")).data).toBe(false);
  });

  it("is false for an anonymous caller", async () => {
    expect((await anonClient().rpc("is_cms_operator")).data).toBe(false);
  });
});
