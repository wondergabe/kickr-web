import { describe, it, expect } from "vitest";
import {
  checkPassphrase,
  issueGateCookie,
  verifyGateCookie,
  gateConfig,
  GATE_TTL_MS,
} from "./cmsGate";

/*
 * Layer 1 of the CMS's three-layer gate, per Appendix A of
 * docs/superpowers/specs/2026-07-26-cms-operator-isolation-design.md — the
 * fallback for Vercel Password Protection, which the Hobby plan doesn't offer.
 *
 * One shared passphrase and a signed cookie. That is adequate ONLY because
 * there is exactly one user and because two more layers sit behind it; it is
 * not a general authentication system and must not grow into one.
 */

const SECRET = "test-secret-not-a-real-one";
const PASSPHRASE = "correct horse battery staple";
const NOW = 1_785_000_000_000;

describe("gateConfig", () => {
  it("returns null unless BOTH env vars are set", () => {
    expect(gateConfig({})).toBeNull();
    expect(gateConfig({ CMS_GATE_PASSPHRASE: PASSPHRASE })).toBeNull();
    expect(gateConfig({ CMS_GATE_SECRET: SECRET })).toBeNull();
  });

  it("treats blank strings as unset — a cleared Vercel var must not read as configured", () => {
    expect(
      gateConfig({ CMS_GATE_PASSPHRASE: "   ", CMS_GATE_SECRET: SECRET }),
    ).toBeNull();
    expect(
      gateConfig({ CMS_GATE_PASSPHRASE: PASSPHRASE, CMS_GATE_SECRET: "" }),
    ).toBeNull();
  });

  it("returns both values when set", () => {
    expect(
      gateConfig({ CMS_GATE_PASSPHRASE: PASSPHRASE, CMS_GATE_SECRET: SECRET }),
    ).toEqual({ passphrase: PASSPHRASE, secret: SECRET });
  });
});

describe("checkPassphrase", () => {
  it("accepts the correct passphrase", async () => {
    expect(await checkPassphrase(PASSPHRASE, PASSPHRASE, SECRET)).toBe(true);
  });

  it("rejects a wrong one", async () => {
    expect(await checkPassphrase("wrong", PASSPHRASE, SECRET)).toBe(false);
  });

  it("rejects a prefix of the correct one", async () => {
    expect(
      await checkPassphrase(PASSPHRASE.slice(0, -1), PASSPHRASE, SECRET),
    ).toBe(false);
  });

  it("rejects an empty submission", async () => {
    expect(await checkPassphrase("", PASSPHRASE, SECRET)).toBe(false);
  });

  /*
   * The comparison must not short-circuit on the first differing byte, or the
   * response time leaks how much of the passphrase is right. We compare HMACs
   * of the two values rather than the values themselves: the digests are always
   * the same length, so the compare loop can't leak length either — which a
   * naive byte-loop over the raw strings still would.
   */
  it("compares values of different lengths without leaking length", async () => {
    expect(await checkPassphrase("x", PASSPHRASE, SECRET)).toBe(false);
    expect(await checkPassphrase("x".repeat(500), PASSPHRASE, SECRET)).toBe(false);
  });
});

describe("gate cookie", () => {
  it("issues a cookie that verifies", async () => {
    const cookie = await issueGateCookie(SECRET, NOW);
    expect(await verifyGateCookie(cookie, SECRET, NOW)).toBe(true);
  });

  it("still verifies just before the 7-day expiry", async () => {
    const cookie = await issueGateCookie(SECRET, NOW);
    expect(await verifyGateCookie(cookie, SECRET, NOW + GATE_TTL_MS - 1000)).toBe(
      true,
    );
  });

  it("rejects an expired cookie", async () => {
    const cookie = await issueGateCookie(SECRET, NOW);
    expect(await verifyGateCookie(cookie, SECRET, NOW + GATE_TTL_MS + 1000)).toBe(
      false,
    );
  });

  it("rejects a tampered signature", async () => {
    const cookie = await issueGateCookie(SECRET, NOW);
    const [expiry, sig] = cookie.split(".");
    const flipped = sig[0] === "a" ? "b" : "a";
    expect(
      await verifyGateCookie(`${expiry}.${flipped}${sig.slice(1)}`, SECRET, NOW),
    ).toBe(false);
  });

  // The expiry is the signed payload, so pushing it out must invalidate the
  // signature — otherwise the cookie never really expires.
  it("rejects an extended expiry", async () => {
    const cookie = await issueGateCookie(SECRET, NOW);
    const [expiry, sig] = cookie.split(".");
    const extended = String(Number(expiry) + GATE_TTL_MS);
    expect(await verifyGateCookie(`${extended}.${sig}`, SECRET, NOW)).toBe(false);
  });

  // Rotation story: changing CMS_GATE_SECRET invalidates every live session.
  it("rejects a cookie signed with a different secret", async () => {
    const cookie = await issueGateCookie("old-secret", NOW);
    expect(await verifyGateCookie(cookie, SECRET, NOW)).toBe(false);
  });

  it("rejects malformed and missing cookies without throwing", async () => {
    for (const bad of [
      undefined,
      "",
      "nodot",
      ".",
      "abc.def",
      `${NOW}.`,
      `.${"0".repeat(64)}`,
      `${NOW}.${"z".repeat(64)}`,
    ]) {
      expect(await verifyGateCookie(bad, SECRET, NOW)).toBe(false);
    }
  });
});
