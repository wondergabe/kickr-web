import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({
  reviewFacilityLeadAction: vi.fn(async () => ({})),
}));

import { FacilityLeadReviewForm } from "./FacilityLeadReviewForm";

describe("FacilityLeadReviewForm", () => {
  it("uses clear create and decline actions for a new facility", () => {
    render(
      <FacilityLeadReviewForm
        leadId="11111111-1111-4111-8111-111111111111"
        matchesExistingFacility={false}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Approve & create facility" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Decline request" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Private operator note")).toBeInTheDocument();
  });

  it("explains when approval will reuse an existing facility", () => {
    render(
      <FacilityLeadReviewForm
        leadId="11111111-1111-4111-8111-111111111111"
        matchesExistingFacility
      />,
    );

    expect(
      screen.getByRole("button", { name: "Approve & link facility" }),
    ).toBeInTheDocument();
  });
});
