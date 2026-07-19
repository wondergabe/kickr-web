import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Breadcrumbs } from "./Breadcrumbs";

const items = [
  { label: "Home", href: "/" },
  { label: "Denver", href: "/soccer/denver" },
  { label: "Pickup soccer" },
];

describe("Breadcrumbs", () => {
  it("renders a labelled breadcrumb nav with an ordered list", () => {
    const { container } = render(<Breadcrumbs items={items} />);
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav).toBeInTheDocument();
    expect(container.querySelector("ol")).toBeInTheDocument();
  });

  it("links every crumb except the current page", () => {
    render(<Breadcrumbs items={items} />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Denver" })).toHaveAttribute(
      "href",
      "/soccer/denver",
    );
    expect(screen.queryByRole("link", { name: "Pickup soccer" })).toBeNull();
  });

  it("marks the last crumb as the current page", () => {
    render(<Breadcrumbs items={items} />);
    expect(screen.getByText("Pickup soccer")).toHaveAttribute("aria-current", "page");
  });
});
