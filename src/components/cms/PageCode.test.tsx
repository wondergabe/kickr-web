import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { PageCode } from "./PageCode";
import { PAGE_SCOPE_ATTR } from "@/lib/cms/pageCss";

describe("PageCode", () => {
  it("emits page CSS scoped to the page", () => {
    const { container } = render(
      <PageCode slug="guide" css="h2 { color: red; }" js={null} jsonLd={null} />,
    );
    const style = container.querySelector("style")!;
    expect(style.innerHTML).toContain(`@scope ([${PAGE_SCOPE_ATTR}="guide"])`);
  });

  it("emits operator JSON-LD as application/ld+json", () => {
    const { container } = render(
      <PageCode slug="guide" css={null} js={null} jsonLd={{ "@type": "HowTo" }} />,
    );
    const script = container.querySelector('script[type="application/ld+json"]')!;
    expect(JSON.parse(script.innerHTML)).toEqual({ "@type": "HowTo" });
  });

  it("emits page JavaScript", () => {
    const { container } = render(
      <PageCode slug="guide" css={null} js="window.x = 1" jsonLd={null} />,
    );
    const scripts = Array.from(container.querySelectorAll("script")).filter(
      (s) => s.getAttribute("type") !== "application/ld+json",
    );
    expect(scripts[0].innerHTML).toBe("window.x = 1");
  });

  it("emits nothing at all when every field is empty", () => {
    const { container } = render(
      <PageCode slug="guide" css={null} js={null} jsonLd={null} />,
    );
    expect(container.innerHTML).toBe("");
  });

  // Serialising with JSON.stringify alone would let a "</script>" inside a
  // string close the tag early.
  it("escapes a closing script tag hidden in the JSON-LD", () => {
    const { container } = render(
      <PageCode slug="g" css={null} js={null} jsonLd={{ name: "</script>" }} />,
    );
    expect(container.innerHTML).not.toContain("</script><");
  });
});
