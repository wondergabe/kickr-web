import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// The real action is a server module (imports next/headers + the Supabase
// server client), which can't run in jsdom — stub it. Vitest hoists vi.mock
// above the WaitlistForm import.
vi.mock("@/app/actions", () => ({
  submitVenueLead: vi.fn(async () => ({ status: "idle" })),
}));

import { WaitlistForm } from "./WaitlistForm";

describe("WaitlistForm", () => {
  it("renders the required fields in the idle state", () => {
    render(<WaitlistForm />);

    const facility = screen.getByPlaceholderText("Castle Rock Indoor");
    expect(facility).toBeRequired();

    const email = screen.getByPlaceholderText("you@venue.com");
    expect(email).toBeRequired();
    expect(email).toHaveAttribute("type", "email");
  });

  it("shows the submit call-to-action", () => {
    render(<WaitlistForm />);
    expect(
      screen.getByRole("button", { name: "Request access" }),
    ).toBeInTheDocument();
  });

  it("does not show the success confirmation before submitting", () => {
    render(<WaitlistForm />);
    expect(screen.queryByText("You're on the list")).not.toBeInTheDocument();
  });
});
