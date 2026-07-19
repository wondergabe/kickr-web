import { describe, it, expect, vi, beforeEach } from "vitest";

const repriceSlot = vi.fn();
vi.mock("@/lib/db/facilities", () => ({
  repriceSlot: (...args: unknown[]) => repriceSlot(...args),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { repriceSlotAction } from "./actions";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => vi.clearAllMocks());

describe("repriceSlotAction", () => {
  it("rejects an invalid price without hitting the database", async () => {
    const res = await repriceSlotAction(
      {},
      form({ slotId: "s1", facilityId: "f1", price: "-5" }),
    );
    expect(res).toEqual({ error: expect.stringMatching(/valid price/i) });
    expect(repriceSlot).not.toHaveBeenCalled();
  });

  it("reprices and returns ok on success", async () => {
    repriceSlot.mockResolvedValue(undefined);
    const res = await repriceSlotAction(
      {},
      form({ slotId: "s1", facilityId: "f1", price: "120" }),
    );
    expect(res).toEqual({ ok: true });
    expect(repriceSlot).toHaveBeenCalledWith(expect.anything(), "s1", 120);
  });

  it("surfaces the DB guard message on failure", async () => {
    repriceSlot.mockRejectedValue(
      new Error("Cannot reprice a slot that is not open (status is claimed)."),
    );
    const res = await repriceSlotAction(
      {},
      form({ slotId: "s1", facilityId: "f1", price: "120" }),
    );
    expect(res.error).toMatch(/not open/i);
  });
});
