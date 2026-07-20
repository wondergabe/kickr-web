import { afterEach, describe, expect, it, vi } from "vitest";
import { isPasswordPwned } from "./pwnedPassword";

// SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
//   prefix (sent to the API) = 5BAA6
//   suffix (matched locally)  = 1E4C9B93F3F0682250B6CF8331B7EE68FD8
const KNOWN_SUFFIX = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";

function mockRange(body: string, ok = true) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    text: () => Promise.resolve(body),
  } as unknown as Response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("isPasswordPwned", () => {
  it("flags a password whose suffix appears with a non-zero count", async () => {
    // HIBP returns CRLF-delimited SUFFIX:COUNT rows, uppercase, prefix stripped.
    mockRange(`00000000000000000000000000000000001:3\r\n${KNOWN_SUFFIX}:9600854\r\n`);
    expect(await isPasswordPwned("password")).toBe(true);
  });

  it("passes a password whose suffix is absent from the range", async () => {
    mockRange(`00000000000000000000000000000000001:3\r\nABCDEF0123456789ABCDEF0123456789ABC:7\r\n`);
    expect(await isPasswordPwned("password")).toBe(false);
  });

  it("ignores padding rows (count 0)", async () => {
    // Add-Padding decoys are returned with a count of 0 — never a real hit.
    mockRange(`${KNOWN_SUFFIX}:0\r\n`);
    expect(await isPasswordPwned("password")).toBe(false);
  });

  it("only sends the 5-char hash prefix — never the password or full hash", async () => {
    const fetchMock = mockRange("");
    await isPasswordPwned("password");
    const calledUrl = String(fetchMock.mock.calls[0][0]);
    // Exact match proves only the 5-char prefix is sent — no full hash, no suffix.
    expect(calledUrl).toBe("https://api.pwnedpasswords.com/range/5BAA6");
    expect(calledUrl).not.toContain(KNOWN_SUFFIX);
  });

  it("fails open (returns false) when the request throws", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network down"));
    vi.stubGlobal("fetch", fetchMock);
    expect(await isPasswordPwned("password")).toBe(false);
  });

  it("fails open (returns false) on a non-200 response", async () => {
    mockRange("", false);
    expect(await isPasswordPwned("password")).toBe(false);
  });
});
