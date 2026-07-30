import { beforeEach, describe, expect, it, vi } from "vitest";

const { isOperator, reviewHostApplication, revalidatePath } = vi.hoisted(() => ({
  isOperator: vi.fn(),
  reviewHostApplication: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db/claims", () => ({
  isOperator: (...args: unknown[]) => isOperator(...args),
}));
vi.mock("@/lib/db/hosts", () => ({
  reviewHostApplication: (...args: unknown[]) =>
    reviewHostApplication(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ client: true })),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

import { reviewHostApplicationAction } from "./actions";

function form(decision = "approve"): FormData {
  const data = new FormData();
  data.set("applicationId", "11111111-1111-4111-8111-111111111111");
  data.set("decision", decision);
  data.set("note", "Reviewed by Gabe.");
  return data;
}

beforeEach(() => vi.clearAllMocks());

describe("reviewHostApplicationAction", () => {
  it("rejects a missing decision before touching the database", async () => {
    await expect(reviewHostApplicationAction({}, form(""))).resolves.toEqual({
      error: "Choose approve or reject.",
    });
    expect(isOperator).not.toHaveBeenCalled();
  });

  it("fails closed for a non-operator", async () => {
    isOperator.mockResolvedValue(false);

    await expect(reviewHostApplicationAction({}, form())).resolves.toEqual({
      error: "Only a kickr operator can review host applications.",
    });
    expect(reviewHostApplication).not.toHaveBeenCalled();
  });

  it("records approval and refreshes the host and game queues", async () => {
    isOperator.mockResolvedValue(true);
    reviewHostApplication.mockResolvedValue(undefined);

    await expect(reviewHostApplicationAction({}, form())).resolves.toEqual({
      ok: true,
    });
    expect(reviewHostApplication).toHaveBeenCalledWith(
      { client: true },
      "11111111-1111-4111-8111-111111111111",
      true,
      "Reviewed by Gabe.",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/admin/hosts");
    expect(revalidatePath).toHaveBeenCalledWith("/admin/games");
  });
});
