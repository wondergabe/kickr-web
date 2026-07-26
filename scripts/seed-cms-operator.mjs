// One-off: create a DURABLE CMS operator on kickr-test so the CMS/SEO surfaces
// can be click-tested in a browser. The vitest fixtures create and then delete
// their operators, so between runs `cms_operators` is empty and every /cms and
// /seo page fails its isCmsOperator() guard.
//
// Mirrors tests/support/testClients.ts createConfirmedUser + the cms_operators
// insert in seedCmsRoleFixture, and re-applies the repo's prod refusal guard
// from tests/support/testEnv.ts.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const PROD_PROJECT_REF = "xrduhifwueagtlwibhme";
const EMAIL = "cms-operator@kickrtest.local";

const env = Object.fromEntries(
  readFileSync(".env.test", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
    }),
);

const url = env.SUPABASE_TEST_URL;
const serviceKey = env.SUPABASE_TEST_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Missing SUPABASE_TEST_* in .env.test");
if (url.includes(PROD_PROJECT_REF)) {
  throw new Error(`Refusing to seed PRODUCTION (${PROD_PROJECT_REF}).`);
}

const svc = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Password shape matches the fixtures' (upper/lower/digit/symbol) so it clears
// any Supabase password policy the project has enabled.
const password = `Cms-${Math.random().toString(36).slice(2, 10)}Aa1!`;

// Idempotent: reuse the account if a previous run already made it.
const { data: list, error: listErr } = await svc.auth.admin.listUsers({ perPage: 200 });
if (listErr) throw new Error(`listUsers failed: ${listErr.message}`);
const existing = list.users.find((u) => u.email === EMAIL);

let userId;
if (existing) {
  userId = existing.id;
  const { error } = await svc.auth.admin.updateUserById(userId, {
    password,
    email_confirm: true,
  });
  if (error) throw new Error(`updateUser failed: ${error.message}`);
  console.log(`Reused existing account, password reset: ${EMAIL}`);
} else {
  const { data, error } = await svc.auth.admin.createUser({
    email: EMAIL,
    password,
    email_confirm: true,
  });
  if (error) throw new Error(`createUser failed: ${error.message}`);
  userId = data.user.id;
  console.log(`Created account: ${EMAIL}`);
}

const { error: opErr } = await svc
  .from("cms_operators")
  .upsert({ user_id: userId }, { onConflict: "user_id" });
if (opErr) throw new Error(`cms_operators insert failed: ${opErr.message}`);

// Deliberately NOT added to portal_operators — the whole point of the
// isolation branch is that the two roles are disjoint. A CMS operator must
// not be able to review facility claims.
const { data: check } = await svc.from("cms_operators").select("user_id");

console.log("\n  user_id:  ", userId);
console.log("  email:    ", EMAIL);
console.log("  password: ", password);
console.log("  cms_operators rows now:", check?.length ?? 0);
