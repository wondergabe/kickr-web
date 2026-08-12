import { describe, it, expect, vi, beforeEach } from "vitest";

const repriceSlot = vi.fn();
const updateFieldDefaultPrice = vi.fn();
const setSlotClosed = vi.fn();
vi.mock("@/lib/db/facilities", () => ({
  repriceSlot: (...args: unknown[]) => repriceSlot(...args),
  updateFieldDefaultPrice: (...args: unknown[]) => updateFieldDefaultPrice(...args),
  setSlotClosed: (...args: unknown[]) => setSlotClosed(...args),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import {
  repriceSlotAction,
  updateFieldPriceAction,
  toggleSlotAction,
} from "./actions";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => vi.clearAllMocks());

describe("repriceSlotAction", () => {
  it("rejects an invalid field cost without hitting the database", async () => {
    const res = await repriceSlotAction(
      {},
      form({ slotId: "s1", facilityId: "f1", price: "-5" }),
    );
    expect(res).toEqual({ error: expect.stringMatching(/valid field cost/i) });
    expect(repriceSlot).not.toHaveBeenCalled();
  });

  it("sets the field cost and returns ok on success", async () => {
    repriceSlot.mockResolvedValue(undefined);
    const res = await repriceSlotAction(
      {},
      form({ slotId: "s1", facilityId: "f1", price: "120" }),
    );
    expect(res).toEqual({ ok: true });
    expect(repriceSlot).toHaveBeenCalledWith(expect.anything(), "s1", 120);
  });

  // A claimed session is no longer refused up front — the DB re-quotes it. The
  // one remaining guard is a session that already took money.
  it("surfaces the paid-player lock from the database", async () => {
    repriceSlot.mockRejectedValue(
      new Error(
        "This session already has a paid player, so its field cost is locked.",
      ),
    );
    const res = await repriceSlotAction(
      {},
      form({ slotId: "s1", facilityId: "f1", price: "120" }),
    );
    expect(res.error).toMatch(/paid player/i);
  });
});

describe("updateFieldPriceAction", () => {
  it("rejects an invalid price without hitting the database", async () => {
    const res = await updateFieldPriceAction(
      {},
      form({ fieldId: "fld1", facilityId: "f1", price: "-1" }),
    );
    expect(res).toEqual({ error: expect.stringMatching(/valid price/i) });
    expect(updateFieldDefaultPrice).not.toHaveBeenCalled();
  });

  it("updates and returns ok", async () => {
    updateFieldDefaultPrice.mockResolvedValue(undefined);
    const res = await updateFieldPriceAction(
      {},
      form({ fieldId: "fld1", facilityId: "f1", price: "80" }),
    );
    expect(res).toEqual({ ok: true });
    expect(updateFieldDefaultPrice).toHaveBeenCalledWith(expect.anything(), "fld1", 80);
  });
});

describe("toggleSlotAction", () => {
  it("closes a slot on request", async () => {
    setSlotClosed.mockResolvedValue(undefined);
    const res = await toggleSlotAction(
      {},
      form({ slotId: "s1", facilityId: "f1", closed: "true" }),
    );
    expect(res).toEqual({ ok: true });
    expect(setSlotClosed).toHaveBeenCalledWith(expect.anything(), "s1", true);
  });

  it("surfaces the DB message when the toggle is refused", async () => {
    setSlotClosed.mockRejectedValue(new Error("Only an open slot can be closed."));
    const res = await toggleSlotAction(
      {},
      form({ slotId: "s1", facilityId: "f1", closed: "true" }),
    );
    expect(res.error).toMatch(/open slot can be closed/i);
  });
});
