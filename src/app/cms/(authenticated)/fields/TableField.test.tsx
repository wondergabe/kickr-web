import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TableField } from "./TableField";

/*
 * The grid editor's whole job is keeping the stored table rectangular. A row
 * that's one cell short of its headers puts every later value under the wrong
 * column, so add/remove are tested on the shape they leave behind.
 */
function Harness() {
  const [value, setValue] = useState<{ columns: string[]; rows: string[][] }>({
    columns: ["Venue", "Nights"],
    rows: [["Wide World of Sports", "Mon–Thu"]],
  });

  return (
    <>
      <TableField label="Table" columns={value.columns} rows={value.rows} onChange={setValue} />
      <output data-testid="shape">{JSON.stringify(value)}</output>
    </>
  );
}

function shape() {
  return JSON.parse(screen.getByTestId("shape").textContent ?? "{}") as {
    columns: string[];
    rows: string[][];
  };
}

describe("TableField", () => {
  it("adds a column to the headings and to every row at once", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "+ Column" }));

    const { columns, rows } = shape();
    expect(columns).toHaveLength(3);
    expect(rows[0]).toHaveLength(3);
  });

  it("adds a row already sized to the columns", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "+ Row" }));

    const { columns, rows } = shape();
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(columns.map(() => ""));
  });

  it("removes a column's cells with its heading, so no value shifts", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Remove column 1" }));

    expect(shape()).toEqual({ columns: ["Nights"], rows: [["Mon–Thu"]] });
  });

  it("edits a cell in place", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole("textbox", { name: "Row 1, Nights" }), "!");

    expect(shape().rows[0][1]).toBe("Mon–Thu!");
  });
});
