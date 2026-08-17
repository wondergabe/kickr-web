// Serves the Apple App Site Association (AASA) file for universal links, at
// /.well-known/apple-app-site-association with content-type application/json and
// no redirect (Apple's requirements). Universal links open getkickr.com/match/{id}
// directly in the kickr app (matches the app's `applinks:getkickr.com` entitlement).
//
// Two audiences, and iOS needs both:
//   • `applinks`  — the game link opens the installed app.
//   • `appclips`  — the same link offers the App Clip to someone who does NOT
//     have the app, matching the clip's `appclips:getkickr.com` entitlement.
// Both take the full app ID (team prefix + bundle id); the clip's bundle id is
// the app's plus `.Clip`.

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: ["QGPQ468D32.Soccer.Game-Finded"],
          components: [
            { "/": "/match/*", comment: "Open a specific game in the kickr app" },
          ],
        },
      ],
    },
    appclips: {
      apps: ["QGPQ468D32.Soccer.Game-Finded.Clip"],
    },
  });
}
