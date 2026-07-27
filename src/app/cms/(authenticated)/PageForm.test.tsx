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

/*
 * §10 of docs/superpowers/specs/2026-07-26-cms-code-pages-design.md: a new page
 * opens as a code page, but must offer "a one-click switch to the block editor
 * before anything is saved." Before this fix, codeMode was derived purely from
 * `blocks` and BlockEditor was never rendered while codeMode was true — a new
 * page had no path to the block editor at all.
 */
describe("PageForm code/block switch", () => {
  it("offers a one-click switch to the block editor on a new page", async () => {
    render(<PageForm />);

    expect(
      screen.getByRole("button", { name: /use the block editor instead/i }),
    ).toBeInTheDocument();
  });

  it("renders the block editor after the switch is clicked", async () => {
    const user = userEvent.setup();
    render(<PageForm />);

    await user.click(screen.getByRole("button", { name: /use the block editor instead/i }));

    // BlockEditor's own empty-state copy — proof the block editor, not the code
    // panes, is now mounted.
    expect(
      screen.getByText(/pick a block to start/i),
    ).toBeInTheDocument();
  });

  it("hides the switch once HTML has been typed, so switching can't silently discard it", async () => {
    const user = userEvent.setup();
    render(<PageForm />);

    await user.type(screen.getByRole("textbox", { name: "HTML" }), "<p>hello</p>");

    expect(
      screen.queryByRole("button", { name: /use the block editor instead/i }),
    ).not.toBeInTheDocument();
  });
});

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

describe("PageForm category", () => {
  it("shows the composite URL as the category is typed", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    const field = (name: string) =>
      document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

    await user.type(field("slug"), "how-to");
    await user.type(field("category"), "blog");

    expect(screen.getByText("/blog/how-to")).toBeInTheDocument();
  });

  it("shows the top-level URL when no category is set", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await user.type(
      document.querySelector<HTMLInputElement>('input[name="slug"]')!,
      "how-to",
    );

    expect(screen.getByText("/how-to")).toBeInTheDocument();
  });

  it("warns on a reserved category before submit", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await user.type(
      document.querySelector<HTMLInputElement>('input[name="category"]')!,
      "resources",
    );

    expect(screen.getByText(/reserved path/i)).toBeInTheDocument();
  });

  // The warning text is advisory; the gate is what actually stops a bad
  // publish. Assert the buttons themselves are disabled, not just that the
  // warning renders — a warning nobody reads is not a gate.
  it("disables Publish and Save as draft while the category is reserved", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await fillRequiredFields(user);
    await user.type(
      document.querySelector<HTMLInputElement>('input[name="category"]')!,
      "resources",
    );

    expect(screen.getByRole("button", { name: /^Publish$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Save as draft/i })).toBeDisabled();
  });

  it("re-enables Publish and Save as draft once the reserved category is cleared", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await fillRequiredFields(user);
    const categoryField = document.querySelector<HTMLInputElement>(
      'input[name="category"]',
    )!;
    await user.type(categoryField, "resources");
    await user.clear(categoryField);

    expect(screen.getByRole("button", { name: /^Publish$/i })).not.toBeDisabled();
    expect(screen.getByRole("button", { name: /Save as draft/i })).not.toBeDisabled();
  });

  it("submits the category", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    const field = (name: string) =>
      document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

    await user.type(field("title"), "A page title long enough");
    await user.type(field("slug"), "a-page-title-long-enough");
    await user.type(field("category"), "blog");
    await user.click(screen.getByRole("button", { name: /^Publish$/i }));

    expect(captured[0].get("category")).toBe("blog");
  });
});
