"use client";

import { Button } from "@/components/ui/Button";
import { RowButton } from "../controls";

const cellCls =
  "w-full rounded-md border border-border bg-background/60 px-2 py-1.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

/**
 * Grid editor for a dataTable block. Columns and rows are edited in place and
 * always move together, so the stored shape stays rectangular — the renderer
 * never has to reason about a ragged row, and no cell can end up under the
 * wrong heading.
 */
export function TableField({
  label,
  columns,
  rows,
  onChange,
}: {
  label: string;
  columns: string[];
  rows: string[][];
  onChange: (next: { columns: string[]; rows: string[][] }) => void;
}) {
  const setColumn = (i: number, value: string) => {
    const next = [...columns];
    next[i] = value;
    onChange({ columns: next, rows });
  };

  const setCell = (r: number, c: number, value: string) => {
    const next = rows.map((row) => [...row]);
    next[r][c] = value;
    onChange({ columns, rows: next });
  };

  const addColumn = () =>
    onChange({ columns: [...columns, ""], rows: rows.map((row) => [...row, ""]) });

  const removeColumn = (i: number) =>
    onChange({
      columns: columns.filter((_, x) => x !== i),
      rows: rows.map((row) => row.filter((_, x) => x !== i)),
    });

  const addRow = () => onChange({ columns, rows: [...rows, columns.map(() => "")] });

  const removeRow = (r: number) => onChange({ columns, rows: rows.filter((_, x) => x !== r) });

  return (
    <div>
      <span className="block text-xs font-medium text-muted">{label}</span>
      <div className="mt-1 overflow-x-auto rounded-lg border border-border p-2">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {columns.map((col, i) => (
                <th key={i} className="p-1 align-bottom">
                  <input
                    value={col}
                    onChange={(e) => setColumn(i, e.target.value)}
                    placeholder={`Column ${i + 1}`}
                    aria-label={`Column ${i + 1} heading`}
                    className={`${cellCls} font-semibold`}
                  />
                  <div className="mt-1 text-center">
                    <RowButton label={`Remove column ${i + 1}`} danger onClick={() => removeColumn(i)}>
                      ✕
                    </RowButton>
                  </div>
                </th>
              ))}
              <th className="w-8 p-1" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} className="p-1">
                    <input
                      value={cell}
                      onChange={(e) => setCell(r, c, e.target.value)}
                      aria-label={`Row ${r + 1}, ${columns[c]?.trim() || `column ${c + 1}`}`}
                      className={cellCls}
                    />
                  </td>
                ))}
                <td className="p-1 align-middle">
                  <RowButton label={`Remove row ${r + 1}`} danger onClick={() => removeRow(r)}>
                    ✕
                  </RowButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={addColumn}>
          + Column
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={addRow}>
          + Row
        </Button>
      </div>
    </div>
  );
}
