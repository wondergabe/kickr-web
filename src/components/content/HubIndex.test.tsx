import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { HubIndex, type HubItem } from "./HubIndex";

const items: HubItem[] = [
  { href: "/fields/centennial-sportsplex", title: "Centennial Sportsplex" },
  { href: "/fields/vida-soccer-arena", title: "Vida Soccer Arena" },
];

describe("HubIndex", () => {
  it("renders every item as a real link in a list", () => {
    const { container } = render(<HubIndex items={items} />);
    expect(container.querySelector("ul")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Centennial Sportsplex" }),
    ).toHaveAttribute("href", "/fields/centennial-sportsplex");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("renders a pagination nav with the current page marked", () => {
    render(
      <HubIndex
        items={items}
        pagination={{
          page: 2,
          totalPages: 3,
          hrefForPage: (p) => (p === 1 ? "/soccer/denver" : `/soccer/denver?page=${p}`),
        }}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Pagination" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "2" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Previous page" })).toHaveAttribute(
      "href",
      "/soccer/denver",
    );
  });

  it("omits pagination when there is a single page", () => {
    render(
      <HubIndex
        items={items}
        pagination={{ page: 1, totalPages: 1, hrefForPage: () => "/" }}
      />,
    );
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });
});
