import { describe, it, expect } from "vitest";
import { sanitizeCmsHtml } from "./sanitize";

describe("sanitizeCmsHtml", () => {
  it("keeps allowed formatting tags", () => {
    const html =
      "<h2>Title</h2><p>Some <strong>bold</strong> and <em>italic</em> text.</p><ul><li>one</li></ul>";
    expect(sanitizeCmsHtml(html)).toBe(html);
  });

  it("strips <script> and event handlers", () => {
    const out = sanitizeCmsHtml(
      '<p onclick="steal()">hi</p><script>alert(1)</script>',
    );
    expect(out).not.toContain("script");
    expect(out).not.toContain("onclick");
    expect(out).toContain("<p>hi</p>");
  });

  it("drops javascript: URLs but keeps http links, hardened", () => {
    const out = sanitizeCmsHtml('<a href="javascript:alert(1)">x</a>');
    expect(out).not.toContain("javascript:");

    const safe = sanitizeCmsHtml('<a href="https://example.com">x</a>');
    expect(safe).toContain('href="https://example.com"');
    expect(safe).toContain('rel="noopener noreferrer nofollow"');
    expect(safe).toContain('target="_blank"');
  });

  it("keeps images with http(s) src and alt, drops other schemes", () => {
    expect(sanitizeCmsHtml('<img src="https://cdn/x.png" alt="x">')).toContain(
      'src="https://cdn/x.png"',
    );
    expect(sanitizeCmsHtml('<img src="data:image/png;base64,AAAA" alt="x">')).not.toContain(
      "data:image",
    );
  });

  it("removes disallowed structural tags like <div>/<span>/<style>", () => {
    const out = sanitizeCmsHtml(
      '<div><span>x</span></div><style>body{}</style><p>keep</p>',
    );
    expect(out).not.toMatch(/<div|<span|<style/);
    expect(out).toContain("<p>keep</p>");
  });

  it("keeps the curated block markers (callout aside, button link class)", () => {
    const callout = sanitizeCmsHtml('<aside class="cms-callout"><p>note</p></aside>');
    expect(callout).toContain('class="cms-callout"');
    expect(callout).toContain("<p>note</p>");

    const button = sanitizeCmsHtml('<a class="cms-button" href="https://x.com">Go</a>');
    expect(button).toContain('class="cms-button"');
    expect(button).toContain('href="https://x.com"');
  });

  it("strips class values outside the curated allowlist", () => {
    const out = sanitizeCmsHtml('<aside class="cms-callout evil"><p>x</p></aside>');
    expect(out).toContain("cms-callout");
    expect(out).not.toContain("evil");
    // A bare paragraph can't carry an arbitrary class.
    expect(sanitizeCmsHtml('<p class="hack">x</p>')).not.toContain("hack");
  });

  it("handles null/empty input", () => {
    expect(sanitizeCmsHtml("")).toBe("");
    // @ts-expect-error exercising the runtime guard
    expect(sanitizeCmsHtml(null)).toBe("");
  });
});
