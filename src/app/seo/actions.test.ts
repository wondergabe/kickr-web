import { describe, it, expect, vi, beforeEach } from "vitest";

const upsertPageMeta = vi.fn();
const deletePageMeta = vi.fn();
vi.mock("@/lib/db/seo", () => ({
  upsertPageMeta: (...a: unknown[]) => upsertPageMeta(...a),
  deletePageMeta: (...a: unknown[]) => deletePageMeta(...a),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { savePageMetaAction } from "./actions";

function form(path: string) {
  const fd = new FormData();
  fd.set("path", path);
  fd.set("title", "A title");
  fd.set("description", "");
  return fd;
}

beforeEach(() => {
  upsertPageMeta.mockReset();
  deletePageMeta.mockReset();
});

describe("savePageMetaAction path guard", () => {
  it("saves a whitelisted path", async () => {
    const result = await savePageMetaAction({}, form("/facilities"));
    expect(result.ok).toBe(true);
    expect(upsertPageMeta).toHaveBeenCalled();
  });

  /*
   * seo_page_meta covers CODED routes only. A row for a CMS path would save
   * successfully and then be ignored forever, because a CMS page's title and
   * description come from its own columns — the operator would change one
   * setting and see no effect, with nothing to explain why.
   */
  it.each(["/blog/how-to", "/how-it-works", "/anything-else"])(
    "refuses %s — not a coded route",
    async (path) => {
      const result = await savePageMetaAction({}, form(path));
      expect(result.error).toMatch(/not editable here/i);
      expect(upsertPageMeta).not.toHaveBeenCalled();
      expect(deletePageMeta).not.toHaveBeenCalled();
    },
  );
});
