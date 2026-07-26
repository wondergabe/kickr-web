import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/*
 * Publish and Save-as-draft are two submit buttons on one form, so the status
 * they send has to be attached to the button itself. It used to be set by an
 * onClick that called setStatus() into a hidden input — but React re-renders
 * after the event, and the form submits during it, so the FIRST click sent the
 * PREVIOUS status. A new page's first Publish click saved a draft and the badge
 * then said "live". These tests are about the first click specifically.
 */

const captured: FormData[] = [];
vi.mock("./actions", () => ({
  savePageAction: vi.fn(async (_prev: unknown, formData: FormData) => {
    captured.push(formData);
    return { ok: true, slug: String(formData.get("slug") ?? "") };
  }),
  deletePageAction: vi.fn(),
}));

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

// TipTap doesn't need to boot for a status assertion, and a new page renders
// the block editor anyway — this only stops the module-level import cost.
vi.mock("./Editor", () => ({
  Editor: () => null,
}));

import { PageForm } from "./PageForm";

beforeEach(() => {
  captured.length = 0;
  vi.clearAllMocks();
});

// The labels aren't htmlFor-bound, so query the fields the form itself uses.
// Both are `required` — an unfilled form never reaches the action.
async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
  const field = (name: string) =>
    document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
  await user.type(field("title"), "A page title long enough");
  await user.type(field("slug"), "a-page-title-long-enough");
}

describe("PageForm status on submit", () => {
  it("sends status=published on the FIRST Publish click", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await fillRequiredFields(user);

    await user.click(screen.getByRole("button", { name: /^Publish$/i }));

    expect(captured).toHaveLength(1);
    expect(captured[0].get("status")).toBe("published");
  });

  it("sends status=draft on the FIRST Save as draft click", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await fillRequiredFields(user);

    await user.click(screen.getByRole("button", { name: /Save as draft/i }));

    expect(captured).toHaveLength(1);
    expect(captured[0].get("status")).toBe("draft");
  });

  it("sends the status of whichever button was clicked, not the last one", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await fillRequiredFields(user);

    await user.click(screen.getByRole("button", { name: /^Publish$/i }));
    await user.click(screen.getByRole("button", { name: /Save as draft/i }));

    expect(captured.map((f) => f.get("status"))).toEqual(["published", "draft"]);
  });
});
