import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "./Button";

describe("Button", () => {
  it("renders a real <button> by default", () => {
    render(<Button>Go</Button>);
    const el = screen.getByRole("button", { name: "Go" });
    expect(el.tagName).toBe("BUTTON");
  });

  it("forwards the type attribute to the button", () => {
    render(<Button type="submit">Send</Button>);
    expect(screen.getByRole("button", { name: "Send" })).toHaveAttribute(
      "type",
      "submit",
    );
  });

  it("renders a link (anchor) when href is provided", () => {
    render(<Button href="/facilities">Facilities</Button>);
    const link = screen.getByRole("link", { name: "Facilities" });
    expect(link).toHaveAttribute("href", "/facilities");
  });

  it("renders an external anchor for non-internal hrefs", () => {
    render(<Button href="https://example.com">External</Button>);
    const link = screen.getByRole("link", { name: "External" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "https://example.com");
  });

  it("applies the primary variant class by default", () => {
    render(<Button>Primary</Button>);
    expect(screen.getByRole("button", { name: "Primary" })).toHaveClass(
      "bg-brand",
    );
  });

  it("applies the secondary variant class when requested", () => {
    render(<Button variant="secondary">Secondary</Button>);
    const el = screen.getByRole("button", { name: "Secondary" });
    expect(el).toHaveClass("border-border");
    expect(el).not.toHaveClass("bg-brand");
  });

  it("merges a custom className", () => {
    render(<Button className="w-full">Wide</Button>);
    expect(screen.getByRole("button", { name: "Wide" })).toHaveClass("w-full");
  });
});
