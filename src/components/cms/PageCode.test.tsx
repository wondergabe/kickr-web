import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { PageCode, PageScript } from "./PageCode";
import { PAGE_SCOPE_ATTR } from "@/lib/cms/pageCss";

describe("PageCode", () => {
  it("emits page CSS scoped to the page", () => {
    const { container } = render(
      <PageCode slug="guide" css="h2 { color: red; }" jsonLd={null} />,
    );
    const style = container.querySelector("style")!;
    expect(style.innerHTML).toContain(`@scope ([${PAGE_SCOPE_ATTR}="guide"])`);
  });

  it("emits operator JSON-LD as application/ld+json", () => {
    const { container } = render(
      <PageCode slug="guide" css={null} jsonLd={{ "@type": "HowTo" }} />,
    );
    const script = container.querySelector('script[type="application/ld+json"]')!;
    expect(JSON.parse(script.innerHTML)).toEqual({ "@type": "HowTo" });
  });

  it("does not emit the operator's JavaScript", () => {
    // PageCode is mounted before the page content, so the JS must be emitted
    // by PageScript (after the content) instead — see PageScript below.
    const { container } = render(
      <PageCode slug="guide" css={null} jsonLd={null} />,
    );
    const scripts = Array.from(container.querySelectorAll("script")).filter(
      (s) => s.getAttribute("type") !== "application/ld+json",
    );
    expect(scripts).toHaveLength(0);
  });

  it("emits nothing at all when every field is empty", () => {
    const { container } = render(<PageCode slug="guide" css={null} jsonLd={null} />);
    expect(container.innerHTML).toBe("");
  });

  // Serialising with JSON.stringify alone would let a "</script>" inside a
  // string close the tag early.
  it("escapes a closing script tag hidden in the JSON-LD", () => {
    const { container } = render(
      <PageCode slug="g" css={null} jsonLd={{ name: "</script>" }} />,
    );
    expect(container.innerHTML).not.toContain("</script><");
  });
});

describe("PageScript", () => {
  it("emits page JavaScript", () => {
    const { container } = render(<PageScript js="window.x = 1" />);
    const scripts = Array.from(container.querySelectorAll("script"));
    expect(scripts[0].innerHTML).toBe("window.x = 1");
  });

  it("emits nothing when js is blank", () => {
    const { container } = render(<PageScript js={null} />);
    expect(container.innerHTML).toBe("");
  });
});
