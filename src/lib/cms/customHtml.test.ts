import { describe, it, expect } from "vitest";
import { sanitizeCustomHtml, scopeCss, cssProblem } from "./customHtml";

describe("sanitizeCustomHtml", () => {
  it("keeps legitimate structural markup", () => {
    const html = '<section class="grid"><h2>Fields</h2><table><tr><td>A</td></tr></table></section>';
    const out = sanitizeCustomHtml(html);
    expect(out).toContain("<section");
    expect(out).toContain('class="grid"');
    expect(out).toContain("<table>");
  });

  it("strips scripts, handlers and javascript: urls", () => {
    const html =
      '<div onclick="steal()"><script>evil()</script><a href="javascript:evil()">x</a></div>';
    const out = sanitizeCustomHtml(html);
    expect(out).not.toContain("script");
    expect(out).not.toContain("onclick");
    expect(out).not.toContain("javascript:");
  });

  it("drops iframes and forms", () => {
    const out = sanitizeCustomHtml('<iframe src="https://x.com"></iframe><form><input/></form>');
    expect(out).not.toContain("iframe");
    expect(out).not.toContain("<form");
  });

  it("keeps an <h1> — a hand-authored page owns its own heading", () => {
    expect(sanitizeCustomHtml("<h1>Mine now</h1>")).toContain("<h1");
  });
});

describe("scopeCss", () => {
  it("wraps author css so it cannot escape the block", () => {
    const out = scopeCss("h2 { color: red }", "abc");
    expect(out).toBe('@scope ([data-cms-html="abc"]) { h2 { color: red } }');
  });

  it("returns empty for empty input", () => {
    expect(scopeCss("   ", "abc")).toBe("");
  });

  it("refuses to build a scope from an id it can't quote safely", () => {
    expect(scopeCss("h2 { color: red }", 'a"] , * {}')).toBe("");
  });

  // Same escape as cssProblem's brace-balance check, at the block level: an
  // unbalanced `}` would close @scope early and let the rest of the CSS reach
  // outside the block.
  it("drops CSS with unbalanced braces rather than letting it escape @scope", () => {
    expect(scopeCss("h2{color:red} } header{display:none}", "abc")).toBe("");
  });
});

describe("cssProblem", () => {
  it("rejects @import", () => {
    expect(cssProblem('@import url("https://evil.com/x.css");')).toMatch(/@import/i);
  });

  it("rejects javascript: urls", () => {
    expect(cssProblem("a { background: url(javascript:alert(1)) }")).toBeTruthy();
  });

  it("rejects a </style> that would end the tag early", () => {
    expect(cssProblem("h2 { color: red } </style><script>evil()</script>")).toBeTruthy();
  });

  it("accepts ordinary css", () => {
    expect(cssProblem(".hero { padding: 2rem }")).toBeNull();
  });

  // An extra `}` closes the wrapping @scope early, so whatever follows (here a
  // bare `header` selector) becomes a document-level rule instead of staying
  // inside the block/page wrapper.
  it("rejects an extra closing brace that would end @scope early", () => {
    expect(cssProblem("h2{color:red} } header{display:none}")).toBeTruthy();
  });

  it("rejects a stray closing brace before any opening one", () => {
    expect(cssProblem("} h2 { color: red }")).toBeTruthy();
  });

  it("rejects a missing closing brace", () => {
    expect(cssProblem("h2 { color: red")).toBeTruthy();
  });
});
