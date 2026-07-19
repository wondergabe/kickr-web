// Serves the Apple App Site Association (AASA) file for universal links, at
// /.well-known/apple-app-site-association with content-type application/json and
// no redirect (Apple's requirements). Universal links open getkickr.com/match/{id}
// directly in the kickr app (matches the app's `applinks:getkickr.com` entitlement).
//
// ⚠ BEFORE LAUNCH: replace the placeholder appID with the real one —
//   "<APPLE_TEAM_ID>.<BUNDLE_ID>"
// The 10-char Team ID is in your Apple Developer account / Xcode signing. The
// bundle ID is the app target's identifier (the Apple Pay merchant is
// `merchant.Soccer.Game-Finded`, which hints the bundle id but confirm it).

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: ["[APPLE_TEAM_ID].[BUNDLE_ID]"],
          components: [
            { "/": "/match/*", comment: "Open a specific game in the kickr app" },
          ],
        },
      ],
    },
  });
}
