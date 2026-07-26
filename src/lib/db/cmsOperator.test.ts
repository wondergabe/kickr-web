import { describe, it, expect, vi } from "vitest";
import { isCmsOperator } from "./cmsOperator";

function client(result: { data: unknown; error: unknown }) {
  return { rpc: vi.fn().mockResolvedValue(result) } as never;
}

describe("isCmsOperator", () => {
  it("is true only when the RPC returns exactly true", async () => {
    expect(await isCmsOperator(client({ data: true, error: null }))).toBe(true);
  });

  it("is false when the RPC returns false", async () => {
    expect(await isCmsOperator(client({ data: false, error: null }))).toBe(false);
  });

  it("fails closed when the RPC errors", async () => {
    expect(
      await isCmsOperator(client({ data: true, error: { message: "boom" } })),
    ).toBe(false);
  });
});
