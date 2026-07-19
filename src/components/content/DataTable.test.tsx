import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DataTable, type Column } from "./DataTable";

const columns: Column[] = [
  { key: "field", header: "Field", rowHeader: true },
  { key: "surface", header: "Surface" },
  { key: "price", header: "Drop-in", numeric: true },
];

const rows = [
  { field: "Centennial Sportsplex", surface: "Premium turf", price: "$12.50" },
  { field: "Vida Soccer Arena", surface: "Indoor court", price: "$14.00" },
];

describe("DataTable", () => {
  it("renders a semantic table with thead/tbody and a caption", () => {
    const { container } = render(
      <DataTable columns={columns} rows={rows} caption="Denver fields" />,
    );
    expect(container.querySelector("table")).toBeInTheDocument();
    expect(container.querySelector("thead")).toBeInTheDocument();
    expect(container.querySelector("tbody")).toBeInTheDocument();
    expect(container.querySelector("caption")).toHaveTextContent("Denver fields");
  });

  it("scopes column headers and row headers", () => {
    const { container } = render(<DataTable columns={columns} rows={rows} />);
    expect(container.querySelectorAll('th[scope="col"]')).toHaveLength(3);
    // one row header per data row
    expect(container.querySelectorAll('th[scope="row"]')).toHaveLength(2);
    expect(screen.getByText("Centennial Sportsplex").tagName).toBe("TH");
  });

  it("wraps the table in a horizontal-scroll container for mobile", () => {
    const { container } = render(<DataTable columns={columns} rows={rows} />);
    expect(container.querySelector("table")?.closest(".overflow-x-auto")).not.toBeNull();
  });
});
