import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RelatedLinks } from "./RelatedLinks";

const links = [
  { href: "/soccer/denver", label: "Denver pickup soccer" },
  { href: "/soccer/centennial", label: "Centennial soccer fields" },
];

describe("RelatedLinks", () => {
  it("renders a labelled nav with descriptive link text", () => {
    render(<RelatedLinks title="Nearby" links={links} />);
    const nav = screen.getByRole("navigation", { name: "Nearby" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Denver pickup soccer" })).toHaveAttribute(
      "href",
      "/soccer/denver",
    );
    expect(
      screen.getByRole("link", { name: "Centennial soccer fields" }),
    ).toBeInTheDocument();
  });

  it("renders the title at the requested heading level", () => {
    render(<RelatedLinks title="Related" titleLevel="h3" links={links} />);
    expect(screen.getByRole("heading", { level: 3, name: "Related" })).toBeInTheDocument();
  });
});
