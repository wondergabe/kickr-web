import { describe, it, expect, vi } from "vitest";
import {
  getPageMeta,
  listFaqs,
  listPillars,
  listSpokes,
  upsertPillar,
  upsertSpoke,
} from "./seo";

function fakeSupabase(rpcImpl: (fn: string, args: unknown) => unknown) {
  return {
    rpc: vi.fn(async (fn: string, args: unknown) => rpcImpl(fn, args)),
  } as never;
}

describe("getPageMeta", () => {
  it("returns null when the RPC yields no row (no override set)", async () => {
    const supabase = fakeSupabase(() => ({ data: [], error: null }));
    expect(await getPageMeta(supabase, "/nope")).toBeNull();
  });

  it("maps the row when an override exists", async () => {
    const supabase = fakeSupabase(() => ({
      data: [{ title: "T", description: "D" }],
      error: null,
    }));
    expect(await getPageMeta(supabase, "/")).toEqual({
      title: "T",
      description: "D",
    });
  });

  it("throws with the database message on error", async () => {
    const supabase = fakeSupabase(() => ({
      data: null,
      error: { message: "boom" },
    }));
    await expect(getPageMeta(supabase, "/")).rejects.toThrow(/boom/);
  });
});

describe("listFaqs", () => {
  it("maps snake_case rows to camelCase", async () => {
    const supabase = fakeSupabase(() => ({
      data: [{ id: "1", question: "Q", answer: "A", sort_order: 2 }],
      error: null,
    }));
    expect(await listFaqs(supabase, "home")).toEqual([
      { id: "1", question: "Q", answer: "A", sortOrder: 2 },
    ]);
  });

  it("returns an empty array when data is null", async () => {
    const supabase = fakeSupabase(() => ({ data: null, error: null }));
    expect(await listFaqs(supabase, "facilities")).toEqual([]);
  });
});

describe("listPillars / listSpokes — sections parsing", () => {
  it("parses well-formed sections jsonb into ResourceSection[]", async () => {
    const supabase = fakeSupabase(() => ({
      data: [
        {
          slug: "s",
          title: "T",
          meta_description: "D",
          quick_answer: "Q",
          anchor: "A",
          intro: ["i"],
          sections: [{ heading: "H", paragraphs: ["P1", "P2"] }],
          sort_order: 0,
          updated_at: "2026-07-24T00:00:00Z",
        },
      ],
      error: null,
    }));
    const pillars = await listPillars(supabase);
    expect(pillars[0].sections).toEqual([
      { heading: "H", paragraphs: ["P1", "P2"] },
    ]);
  });

  it("drops malformed section entries instead of throwing", async () => {
    const supabase = fakeSupabase(() => ({
      data: [
        {
          pillar_slug: "p",
          slug: "s",
          title: "T",
          meta_description: "D",
          quick_answer: "Q",
          anchor: "A",
          date_published: "2026-07-24",
          sections: [
            { heading: "Good", paragraphs: ["ok"] },
            { heading: 5, paragraphs: ["bad heading type"] },
            { paragraphs: ["missing heading"] },
            "not even an object",
            { heading: "Bad paragraphs", paragraphs: "not an array" },
          ],
          sort_order: 0,
          updated_at: "2026-07-24T00:00:00Z",
        },
      ],
      error: null,
    }));
    const spokes = await listSpokes(supabase);
    expect(spokes[0].sections).toEqual([{ heading: "Good", paragraphs: ["ok"] }]);
  });

  it("returns an empty sections array when the column is not an array", async () => {
    const supabase = fakeSupabase(() => ({
      data: [
        {
          slug: "s",
          title: "T",
          meta_description: "D",
          quick_answer: "Q",
          anchor: "A",
          intro: [],
          sections: null,
          sort_order: 0,
          updated_at: "2026-07-24T00:00:00Z",
        },
      ],
      error: null,
    }));
    expect((await listPillars(supabase))[0].sections).toEqual([]);
  });
});

describe("upsertPillar / upsertSpoke", () => {
  it("sends camelCase input as the RPC's p_-prefixed args", async () => {
    let captured: unknown;
    const supabase = fakeSupabase((_fn, args) => {
      captured = args;
      return { data: null, error: null };
    });
    await upsertPillar(supabase, {
      slug: "s",
      title: "T",
      metaDescription: "D",
      quickAnswer: "Q",
      anchor: "A",
      intro: ["i"],
      sections: [{ heading: "H", paragraphs: ["P"] }],
      sortOrder: 3,
    });
    expect(captured).toEqual({
      p_slug: "s",
      p_title: "T",
      p_meta_description: "D",
      p_quick_answer: "Q",
      p_anchor: "A",
      p_intro: ["i"],
      p_sections: [{ heading: "H", paragraphs: ["P"] }],
      p_sort_order: 3,
    });
  });

  it("defaults sortOrder to 0 when omitted", async () => {
    let captured: { p_sort_order?: number } | undefined;
    const supabase = fakeSupabase((_fn, args) => {
      captured = args as typeof captured;
      return { data: null, error: null };
    });
    await upsertSpoke(supabase, {
      pillarSlug: "p",
      slug: "s",
      title: "T",
      metaDescription: "D",
      quickAnswer: "Q",
      anchor: "A",
      sections: [],
    });
    expect(captured?.p_sort_order).toBe(0);
  });

  it("surfaces the database's exception message on failure", async () => {
    const supabase = fakeSupabase(() => ({
      data: null,
      error: { message: "Not authorized: only the operator can edit SEO content." },
    }));
    await expect(
      upsertPillar(supabase, {
        slug: "s",
        title: "T",
        metaDescription: "D",
        quickAnswer: "Q",
        anchor: "A",
        intro: [],
        sections: [],
      }),
    ).rejects.toThrow(/only the operator/);
  });
});
