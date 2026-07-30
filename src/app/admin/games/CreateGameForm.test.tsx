import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ApprovedHost, OpenGameSlot } from "@/lib/db/games";

vi.mock("./actions", () => ({
  createAssignedGameAction: vi.fn(async () => ({})),
}));

import { CreateGameForm } from "./CreateGameForm";

const slots: OpenGameSlot[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    facilityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    facilityName: "Peak Indoor",
    facilityTimezone: "America/Denver",
    fieldId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    fieldName: "North Field",
    fieldSize: "7v7",
    startTime: "2026-08-01T18:00:00Z",
    endTime: "2026-08-01T19:30:00Z",
    basePrice: 120,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    facilityId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    facilityName: "Southside Soccer",
    facilityTimezone: "America/Denver",
    fieldId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    fieldName: "Main Field",
    fieldSize: "8v8",
    startTime: "2026-08-02T18:00:00Z",
    endTime: "2026-08-02T19:30:00Z",
    basePrice: 140,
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

const requestKeys = {
  [slots[0].id]: "33333333-3333-4333-8333-333333333333",
  [slots[1].id]: "44444444-4444-4444-8444-444444444444",
};

describe("CreateGameForm", () => {
  it("filters slots by facility and refreshes the recommended roster", async () => {
    const user = userEvent.setup();
    render(
      <CreateGameForm
        slots={slots}
        hosts={hosts}
        requestKeys={requestKeys}
      />,
    );

    expect(screen.getByLabelText("Player cap")).toHaveValue(14);
    expect(screen.getByLabelText("Minimum players")).toHaveValue(12);
    expect(
      screen.getByRole("option", { name: /north field/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /main field/i }),
    ).not.toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText("Facility"),
      slots[1].facilityId,
    );

    expect(
      screen.getByRole("option", { name: /main field/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Player cap")).toHaveValue(16);
    expect(screen.getByLabelText("Minimum players")).toHaveValue(14);
  });

  it("disables publishing when there is no approved host", () => {
    render(
      <CreateGameForm slots={slots} hosts={[]} requestKeys={requestKeys} />,
    );
    const hostSelect = screen.getByLabelText(
      "Assign host",
    ) as HTMLSelectElement;
    expect(
      screen.getByRole("button", { name: /create game & assign host/i }),
    ).toBeDisabled();
    expect(screen.getByRole("option", { name: /no approved hosts/i })).toBe(
      hostSelect.selectedOptions[0],
    );
  });
});
