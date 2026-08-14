import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ApprovedHost, BookableFacility } from "@/lib/db/games";

vi.mock("./actions", () => ({
  createBookedGameAction: vi.fn(async () => ({})),
}));

import { PublishGameForm } from "./PublishGameForm";

const facilities: BookableFacility[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    name: "TOCA Foothills",
    city: "Lakewood",
    timezone: "America/Denver",
    lastFieldSize: "5v5",
    lastFieldCost: 210,
    upcomingGameCount: 2,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    name: "Southside Soccer",
    city: "Littleton",
    timezone: "America/Denver",
    lastFieldSize: "7v7",
    lastFieldCost: 260,
    upcomingGameCount: 0,
  },
];

const hosts: ApprovedHost[] = [
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    displayName: "Alex",
    hostRating: 4.8,
    hostedGamesCount: 12,
  },
];

function renderForm(props: Partial<Parameters<typeof PublishGameForm>[0]> = {}) {
  return render(
    <PublishGameForm
      facilities={facilities}
      hosts={hosts}
      requestKey="33333333-3333-4333-8333-333333333333"
      minDate="2026-08-11"
      {...props}
    />,
  );
}

describe("PublishGameForm", () => {
  it("prefills the format, field cost, and roster from the venue's last booking", async () => {
    const user = userEvent.setup();
    renderForm();

    expect(screen.getByLabelText("Format")).toHaveValue("5v5");
    expect(screen.getByLabelText("Field cost")).toHaveValue(210);
    expect(screen.getByLabelText("Player cap")).toHaveValue(10);
    expect(screen.getByLabelText("Minimum players")).toHaveValue(8);

    await user.selectOptions(screen.getByLabelText("Venue"), facilities[1].id);

    expect(screen.getByLabelText("Format")).toHaveValue("7v7");
    expect(screen.getByLabelText("Field cost")).toHaveValue(260);
    expect(screen.getByLabelText("Player cap")).toHaveValue(14);
    expect(screen.getByLabelText("Minimum players")).toHaveValue(12);
  });

  it("recomputes the roster when the format changes", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.selectOptions(screen.getByLabelText("Format"), "11v11");

    expect(screen.getByLabelText("Player cap")).toHaveValue(22);
    expect(screen.getByLabelText("Minimum players")).toHaveValue(20);
  });

  it("previews the venue-local window and the per-player estimate", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Date"), "2026-09-04");

    // $210 over the 7 paying players behind an 8-player minimum.
    expect(screen.getByText("about $30.00")).toBeInTheDocument();
    expect(
      screen.getByText("Fri, Sep 4 · 7:30 PM – 8:30 PM"),
    ).toBeInTheDocument();
  });

  it("cannot publish without an approved host", () => {
    renderForm({ hosts: [] });

    expect(screen.getByRole("button", { name: /publish game/i })).toBeDisabled();
    expect(
      screen.getByRole("option", { name: /no approved hosts/i }),
    ).toBeInTheDocument();
  });

  it("cannot publish before any venue exists", () => {
    renderForm({ facilities: [] });

    expect(screen.getByRole("button", { name: /publish game/i })).toBeDisabled();
    expect(
      screen.getByRole("option", { name: /no kickr-booked venues yet/i }),
    ).toBeInTheDocument();
  });
});
