import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PlayerAccountNotice, PLAYER_ACCOUNT_MESSAGE } from "./playerAccount";
import { APP_STORE_URL } from "@/lib/appLinks";

describe("PlayerAccountNotice", () => {
  it("says why the portal turned them away", () => {
    render(<PlayerAccountNotice />);
    expect(screen.getByRole("alert")).toHaveTextContent(PLAYER_ACCOUNT_MESSAGE);
  });

  it("points players at the app rather than at another sign-in attempt", () => {
    render(<PlayerAccountNotice />);
    expect(screen.getByRole("link", { name: /app/i })).toHaveAttribute(
      "href",
      APP_STORE_URL,
    );
  });

  it("gives someone who does run a venue a way in", () => {
    render(<PlayerAccountNotice />);
    expect(screen.getByRole("link", { name: /facility/i })).toHaveAttribute(
      "href",
      "/facilities",
    );
  });
});
