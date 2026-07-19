import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// The real action is a server module (next/navigation + Supabase server client),
// which can't run in jsdom — stub it. vi.mock is hoisted above the import.
vi.mock("@/app/login/actions", () => ({
  login: vi.fn(async () => ({})),
}));

import { LoginForm } from "./LoginForm";

describe("LoginForm", () => {
  it("renders required email and password inputs", () => {
    const { container } = render(<LoginForm returnTo="/admin" />);

    const email = screen.getByPlaceholderText("you@venue.com");
    expect(email).toBeRequired();
    expect(email).toHaveAttribute("type", "email");

    const password = container.querySelector<HTMLInputElement>(
      'input[name="password"]',
    );
    expect(password).toBeRequired();
    expect(password).toHaveAttribute("type", "password");
  });

  it("carries returnTo as a hidden field so login can bounce back", () => {
    const { container } = render(<LoginForm returnTo="/admin/facilities" />);
    const hidden = container.querySelector<HTMLInputElement>(
      'input[name="returnTo"]',
    );
    expect(hidden).toHaveValue("/admin/facilities");
  });

  it("shows the sign-in call-to-action and no error initially", () => {
    render(<LoginForm returnTo="/admin" />);
    expect(
      screen.getByRole("button", { name: "Sign in" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
