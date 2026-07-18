import { describe, it, expect } from "vitest";
import {
  assertNotProd,
  requireTestEnv,
  PROD_PROJECT_REF,
  TEST_PROJECT_REF,
} from "./testEnv";

describe("assertNotProd — the prod-id refusal guard (PRD G2)", () => {
  it("refuses a URL containing the prod project ref", () => {
    expect(() =>
      assertNotProd(`https://${PROD_PROJECT_REF}.supabase.co`),
    ).toThrowError(/production/i);
  });

  it("refuses an empty/undefined URL", () => {
    expect(() => assertNotProd(undefined)).toThrowError(/not set/i);
    expect(() => assertNotProd("")).toThrowError(/not set/i);
  });

  it("allows the kickr-test URL", () => {
    const url = `https://${TEST_PROJECT_REF}.supabase.co`;
    expect(assertNotProd(url)).toBe(url);
  });
});

describe("requireTestEnv", () => {
  it("throws if the URL points at prod even when keys are present", () => {
    expect(() =>
      requireTestEnv({
        SUPABASE_TEST_URL: `https://${PROD_PROJECT_REF}.supabase.co`,
        SUPABASE_TEST_ANON_KEY: "anon",
        SUPABASE_TEST_SERVICE_ROLE_KEY: "service",
      }),
    ).toThrowError(/production/i);
  });

  it("throws if a key is missing", () => {
    expect(() =>
      requireTestEnv({
        SUPABASE_TEST_URL: `https://${TEST_PROJECT_REF}.supabase.co`,
        SUPABASE_TEST_ANON_KEY: "anon",
      }),
    ).toThrowError(/SERVICE_ROLE/i);
  });

  it("returns the validated env when everything is present and safe", () => {
    const env = requireTestEnv({
      SUPABASE_TEST_URL: `https://${TEST_PROJECT_REF}.supabase.co`,
      SUPABASE_TEST_ANON_KEY: "anon",
      SUPABASE_TEST_SERVICE_ROLE_KEY: "service",
    });
    expect(env).toEqual({
      url: `https://${TEST_PROJECT_REF}.supabase.co`,
      anonKey: "anon",
      serviceRoleKey: "service",
    });
  });
});
