import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("Apple App Site Association", () => {
  it("associates production match links with the signed Kickr app", async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.json()).resolves.toEqual({
      applinks: {
        details: [
          {
            appIDs: ["QGPQ468D32.Soccer.Game-Finded"],
            components: [
              {
                "/": "/match/*",
                comment: "Open a specific game in the kickr app",
              },
            ],
          },
        ],
      },
    });
  });
});
