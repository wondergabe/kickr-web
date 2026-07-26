import { describe, it, expect } from "vitest";
import { scopePageCss, PAGE_SCOPE_ATTR } from "./pageCss";

describe("scopePageCss", () => {
  it("binds the author's CSS to the page wrapper, verbatim", () => {
    const out = scopePageCss("h2 { color: red; }", "how-it-works");
    expect(out).toBe(
      `@scope ([${PAGE_SCOPE_ATTR}="how-it-works"]) { h2 { color: red; } }`,
    );
  });

  // The whole reason for scoping: a bare selector must not reach site chrome.
  it("keeps a bare element selector inside the wrapper", () => {
    expect(scopePageCss("h2{}", "p")).toContain(`@scope ([${PAGE_SCOPE_ATTR}="p"])`);
  });

  it("drops CSS that fails the shared validator", () => {
    expect(scopePageCss("h2 { color: red; } </style>", "p")).toBe("");
  });

  it("drops CSS when the slug would not survive quoting", () => {
    expect(scopePageCss("h2{}", 'a"b')).toBe("");
  });

  it("returns empty for blank input", () => {
    expect(scopePageCss("", "p")).toBe("");
    expect(scopePageCss("   ", "p")).toBe("");
  });

  // The page-level twin of the same escape: an extra `}` would close @scope
  // early and let the trailing rule repaint the site header instead of staying
  // inside the page wrapper.
  it("drops CSS with unbalanced braces that would escape @scope onto the site chrome", () => {
    expect(scopePageCss("h2{color:red} } header{display:none}", "p")).toBe("");
  });
});
