import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FAQ } from "./FAQ";

const items = [
  { q: "How much does it cost?", a: "A flat price, shown up front." },
  { q: "Do I need to be good?", a: "No — all levels welcome." },
];

describe("FAQ", () => {
  it("renders every question and answer", () => {
    render(<FAQ items={items} />);
    expect(screen.getByText("How much does it cost?")).toBeInTheDocument();
    expect(screen.getByText("A flat price, shown up front.")).toBeInTheDocument();
    expect(screen.getByText("No — all levels welcome.")).toBeInTheDocument();
  });

  it("renders each Q&A as a native details/summary disclosure", () => {
    const { container } = render(<FAQ items={items} />);
    expect(container.querySelectorAll("details")).toHaveLength(2);
    expect(container.querySelectorAll("summary")).toHaveLength(2);
  });
});
