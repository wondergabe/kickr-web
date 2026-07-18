import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { KickrMark } from "./KickrMark";

describe("KickrMark", () => {
  it("exposes an accessible name by default", () => {
    render(<KickrMark />);
    expect(screen.getByRole("img", { name: "kickr" })).toBeInTheDocument();
  });

  it("accepts a custom title", () => {
    render(<KickrMark title="kickr logo" />);
    expect(screen.getByRole("img", { name: "kickr logo" })).toBeInTheDocument();
  });

  it("is decorative (hidden from a11y tree) when title is null", () => {
    const { container } = render(<KickrMark title={null} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("sizes the svg to the given size", () => {
    const { container } = render(<KickrMark size={64} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("width", "64");
    expect(svg).toHaveAttribute("height", "64");
  });

  it("defaults to a SOLID green tile (no gradient) — the gradient is reserved for the app icon", () => {
    const { container } = render(<KickrMark />);
    expect(container.querySelector("rect")).toBeInTheDocument();
    expect(container.querySelector("linearGradient")).not.toBeInTheDocument();
  });

  it("renders the gradient tile only for the gradient variant (icon/favicon/OG)", () => {
    const { container } = render(<KickrMark variant="gradient" />);
    expect(container.querySelector("rect")).toBeInTheDocument();
    expect(container.querySelector("linearGradient")).toBeInTheDocument();
  });

  it("renders a bare glyph (no tile/gradient) for the glyph variant", () => {
    const { container } = render(<KickrMark variant="glyph" />);
    expect(container.querySelector("rect")).not.toBeInTheDocument();
    expect(container.querySelector("linearGradient")).not.toBeInTheDocument();
  });

  it("draws the soccer-ball period by default and drops it when ball is false", () => {
    const { container: withBall } = render(<KickrMark />);
    expect(withBall.querySelector("circle")).toBeInTheDocument();

    const { container: noBall } = render(<KickrMark ball={false} />);
    expect(noBall.querySelector("circle")).not.toBeInTheDocument();
  });
});
