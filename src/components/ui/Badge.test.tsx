import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "./Badge";

describe("Badge", () => {
  it("renders its children", () => {
    render(<Badge>Pickup soccer, sorted</Badge>);
    expect(screen.getByText("Pickup soccer, sorted")).toBeInTheDocument();
  });

  it("shows a status dot only when dot is set", () => {
    const { container: withoutDot } = render(<Badge>No dot</Badge>);
    expect(withoutDot.querySelectorAll("span")).toHaveLength(1); // the badge itself

    const { container: withDot } = render(<Badge dot>With dot</Badge>);
    // badge span + inner dot span
    expect(withDot.querySelectorAll("span")).toHaveLength(2);
  });
});
