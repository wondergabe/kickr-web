// Serves the Apple App Site Association (AASA) file for universal links, at
// /.well-known/apple-app-site-association with content-type application/json and
// no redirect (Apple's requirements). Universal links open getkickr.com/match/{id}
// directly in the kickr app (matches the app's `applinks:getkickr.com` entitlement).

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
  });
}
