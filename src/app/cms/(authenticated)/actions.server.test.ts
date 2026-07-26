import { describe, it, expect, vi, beforeEach } from "vitest";

// Stub the database and Next's cache so these are pure logic assertions about
// the publish gate — no network, no cookies. Mirrors the pattern in
// src/app/cms/login/actions.server.test.ts.
const upsertPage = vi.fn();
vi.mock("@/lib/db/cms", () => ({
  upsertPage: (...args: unknown[]) => upsertPage(...args),
  setPageStatus: vi.fn(),
  deletePage: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({})),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { savePageAction } from "./actions";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

/** A page that clears every blocking check, so only the block under test matters. */
function page(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    slug: "a-test-page",
    title: "A page title that is comfortably long enough",
    metaDescription:
      "A meta description long enough to clear the advisory length check without tripping the 160-character ceiling.",
    status: "published",
    bodyJson: "[]",
    ...overrides,
  };
}

const customHtml = (html: string) =>
  JSON.stringify([{ id: "b1", type: "customHtml", html, css: "" }]);

beforeEach(() => {
  vi.clearAllMocks();
  upsertPage.mockResolvedValue(undefined);
});

describe("savePageAction publish gate", () => {
  // The regression this file was written for: the action sanitized the blocks
  // BEFORE running the checks, and sanitizing strips <h1> — so the only
  // error-severity check could never fire server-side. The editor's panel,
  // which checks the blocks as authored, said "publishing is blocked" while
  // the publish went through and saved.
  it("refuses to publish a Custom HTML block containing an <h1>", async () => {
    const state = await savePageAction(
      {},
      form(page({ bodyJson: customHtml("<h1>Heading</h1><p>Body copy.</p>") })),
    );

    expect(state.error).toMatch(/h1/i);
    expect(upsertPage).not.toHaveBeenCalled();
  });

  it("still stores the sanitized body when the page does publish", async () => {
    const state = await savePageAction(
      {},
      form(page({ bodyJson: customHtml("<h2>Heading</h2><p>Body copy.</p>") })),
    );

    expect(state.error).toBeUndefined();
    expect(state.ok).toBe(true);
    expect(upsertPage).toHaveBeenCalledTimes(1);
  });

  it("lets a draft keep an <h1> — the gate is publish-only", async () => {
    const state = await savePageAction(
      {},
      form(
        page({
          status: "draft",
          bodyJson: customHtml("<h1>Heading</h1><p>Body copy.</p>"),
        }),
      ),
    );

    expect(state.error).toBeUndefined();
    expect(upsertPage).toHaveBeenCalledTimes(1);
  });

  it("stores the block with the <h1> stripped, never the authored HTML", async () => {
    await savePageAction(
      {},
      form(
        page({
          status: "draft",
          bodyJson: customHtml("<h1>Heading</h1><p>Body copy.</p>"),
        }),
      ),
    );

    const saved = upsertPage.mock.calls[0][1] as { bodyJson: { html: string }[] };
    expect(saved.bodyJson[0].html).not.toMatch(/<h1/i);
  });
});
