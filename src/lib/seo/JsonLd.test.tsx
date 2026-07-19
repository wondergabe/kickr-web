import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { JsonLd } from "./JsonLd";
import { graph, organizationNode, webSiteNode } from "./schema";

describe("JsonLd", () => {
  it("renders a native application/ld+json script tag", () => {
    const { container } = render(
      <JsonLd data={graph(organizationNode(), webSiteNode())} />,
    );
    const script = container.querySelector(
      'script[type="application/ld+json"]',
    );
    expect(script).toBeInTheDocument();
  });

  it("emits parseable JSON with the @graph intact", () => {
    const { container } = render(
      <JsonLd data={graph(organizationNode(), webSiteNode())} />,
    );
    const script = container.querySelector(
      'script[type="application/ld+json"]',
    )!;
    const parsed = JSON.parse(script.innerHTML);
    expect(parsed["@context"]).toBe("https://schema.org");
    expect(parsed["@graph"].map((n: { "@type": string }) => n["@type"])).toEqual(
      ["Organization", "WebSite"],
    );
  });

  it("escapes < in content so the script tag cannot be closed early", () => {
    const { container } = render(
      <JsonLd
        data={graph({ "@type": "Thing", name: "</script>bad" })}
      />,
    );
    const script = container.querySelector(
      'script[type="application/ld+json"]',
    )!;
    expect(script.innerHTML).not.toContain("</script>");
    expect(script.innerHTML).toContain("\\u003c");
  });
});
