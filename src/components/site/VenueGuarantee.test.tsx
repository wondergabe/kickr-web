import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VenueGuarantee } from "./VenueGuarantee";

describe("VenueGuarantee", () => {
  it("leads with the guarantee as a section heading", () => {
    render(<VenueGuarantee />);
    expect(
      screen.getByRole("heading", { name: /confirmed or it’s free/i }),
    ).toBeInTheDocument();
  });

  it("states every confirmation promise", () => {
    render(<VenueGuarantee />);
    for (const promise of [
      /the field is locked/i,
      /real players only/i,
      /refunds go to your card/i,
      /ball and bibs are there/i,
      /doors open, lights on/i,
    ]) {
      expect(screen.getByText(promise)).toBeInTheDocument();
    }
  });

  it("renders the promises as a real list, so the markup is extractable", () => {
    const { container } = render(<VenueGuarantee />);
    const items = container.querySelectorAll("ul > li");
    expect(items).toHaveLength(5);
  });

  it("never names a competitor — the promise is about us, not them", () => {
    const { container } = render(<VenueGuarantee />);
    const text = container.textContent ?? "";
    for (const name of ["Plei", "GoodRec", "Volo", "unlike other"]) {
      expect(text).not.toContain(name);
    }
  });
});
