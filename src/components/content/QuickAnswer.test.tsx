import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { QuickAnswer } from "./QuickAnswer";

describe("QuickAnswer", () => {
  it("renders the answer as a single readable paragraph", () => {
    render(
      <QuickAnswer>
        There are 14 turf and indoor fields tracking open pickup slots in Denver
        this week.
      </QuickAnswer>,
    );
    const p = screen.getByText(/14 turf and indoor fields/i);
    expect(p.tagName).toBe("P");
  });

  it("renders an optional heading at the requested level", () => {
    render(
      <QuickAnswer heading="Where can I play pickup soccer in Denver?" headingLevel="h3">
        Anywhere with an open game.
      </QuickAnswer>,
    );
    const h = screen.getByRole("heading", { level: 3 });
    expect(h).toHaveTextContent("Where can I play pickup soccer in Denver?");
  });

  it("omits the eyebrow when passed null", () => {
    render(<QuickAnswer eyebrow={null}>Just the answer.</QuickAnswer>);
    expect(screen.queryByText("Quick answer")).not.toBeInTheDocument();
  });
});
