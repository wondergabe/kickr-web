import { describe, it, expect } from "vitest";
import { parseJsonLd, jsonLdTypes } from "./jsonLd";

describe("parseJsonLd", () => {
  it("accepts an object and returns it", () => {
    expect(parseJsonLd('{"@type":"FAQPage"}')).toEqual({
      ok: true,
      value: { "@type": "FAQPage" },
    });
  });

  it("treats blank as absent, not as an error", () => {
    expect(parseJsonLd("   ")).toEqual({ ok: true, value: null });
  });

  // The operator sees this string, so it has to say what is wrong.
  it("reports the parse error rather than swallowing it", () => {
    const out = parseJsonLd("{nope}");
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error.length).toBeGreaterThan(0);
  });

  it("rejects a bare string or number — JSON-LD is an object or array", () => {
    expect(parseJsonLd('"hello"').ok).toBe(false);
    expect(parseJsonLd("42").ok).toBe(false);
  });
});

describe("jsonLdTypes", () => {
  it("finds the @type of a single node", () => {
    expect(jsonLdTypes({ "@type": "FAQPage" })).toEqual(["FAQPage"]);
  });

  it("finds every @type in an array", () => {
    expect(jsonLdTypes([{ "@type": "FAQPage" }, { "@type": "Article" }]))
      .toEqual(["FAQPage", "Article"]);
  });

  it("looks inside @graph, which is how most people paste it", () => {
    expect(jsonLdTypes({ "@graph": [{ "@type": "WebPage" }] })).toEqual(["WebPage"]);
  });

  it("returns empty for null or a typeless object", () => {
    expect(jsonLdTypes(null)).toEqual([]);
    expect(jsonLdTypes({ name: "x" })).toEqual([]);
  });

  // "@type" as an array of strings is valid JSON-LD (a node with multiple
  // types) and common for blog posts — dropping it silently would let a real
  // duplicate through the seo check with no warning.
  it("collects every string when @type is an array", () => {
    expect(jsonLdTypes({ "@type": ["Article", "BlogPosting"] })).toEqual([
      "Article",
      "BlogPosting",
    ]);
  });
});
