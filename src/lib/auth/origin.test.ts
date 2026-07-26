import { describe, expect, it } from "vitest";
import { getAppOrigin } from "./origin";

describe("getAppOrigin", () => {
  it("uses localhost outside production when APP_ORIGIN is absent", () => {
    expect(getAppOrigin(undefined, "test")).toBe("http://localhost:3000");
  });

  it("requires APP_ORIGIN in production", () => {
    expect(() => getAppOrigin(undefined, "production")).toThrow(
      "APP_ORIGIN must be configured in production",
    );
  });

  it("normalizes an HTTPS origin", () => {
    expect(getAppOrigin("https://app.kickr.example/", "production")).toBe(
      "https://app.kickr.example",
    );
  });

  it.each([
    "http://app.kickr.example",
    "https://user:pass@app.kickr.example",
    "https://app.kickr.example/path",
    "https://app.kickr.example/path/..",
    "https://app.kickr.example/?query=value",
    "https://app.kickr.example/#fragment",
  ])("rejects an invalid application origin: %s", (origin) => {
    expect(() => getAppOrigin(origin, "production")).toThrow(
      "APP_ORIGIN must be an HTTPS origin",
    );
  });
});
