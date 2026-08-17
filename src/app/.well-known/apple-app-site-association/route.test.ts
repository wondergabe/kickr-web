import { describe, it, expect } from "vitest";

import { GET } from "./route";

// The AASA is a contract with iOS, not just a JSON route: a typo in a bundle id
// or a dropped key silently stops game links from opening the app (or offering
// the App Clip), with no build error and no runtime error — just links that
// quietly do nothing on device. Pin the exact shape.

const TEAM_ID = "QGPQ468D32";
const APP_ID = `${TEAM_ID}.Soccer.Game-Finded`;
const CLIP_ID = `${APP_ID}.Clip`;

async function body() {
  return (await GET().json()) as {
    applinks: { details: { appIDs: string[]; components: unknown[] }[] };
    appclips: { apps: string[] };
  };
}

describe("apple-app-site-association", () => {
  it("associates game links with the installed app", async () => {
    const aasa = await body();
    expect(aasa.applinks.details).toHaveLength(1);
    expect(aasa.applinks.details[0].appIDs).toEqual([APP_ID]);
    expect(aasa.applinks.details[0].components).toEqual([
      { "/": "/match/*", comment: "Open a specific game in the kickr app" },
    ]);
  });

  it("offers the App Clip on the same links", async () => {
    const aasa = await body();
    expect(aasa.appclips.apps).toEqual([CLIP_ID]);
  });

  // The clip's bundle id must be the app's plus `.Clip` — Apple requires the
  // app's id to be a prefix, and App Store Connect rejects the build otherwise.
  it("keeps the clip id prefixed by the app id", async () => {
    const aasa = await body();
    const clip = aasa.appclips.apps[0];
    expect(clip.startsWith(`${APP_ID}.`)).toBe(true);
  });

  it("serves JSON with no file extension, as Apple requires", async () => {
    const response = GET();
    expect(response.headers.get("content-type")).toContain("application/json");
  });
});
