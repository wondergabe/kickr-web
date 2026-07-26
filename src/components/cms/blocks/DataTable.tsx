import { Section } from "@/components/ui/Section";
import type { DataTableBlock } from "@/lib/cms/blocks/types";

/**
 * A real table — <thead>/<tbody>, one <th> per column. Card grids and
 * definition-list divs read fine to a human and are invisible to an extractor,
 * so data always lands here. On phones the table scrolls sideways rather than
 * restacking, because restacking severs the row relationship.
 */
export function DataTable({ block }: { block: DataTableBlock }) {
  if (block.columns.length === 0 || block.rows.length === 0) return null;

  return (
    <Section>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
          {block.caption && (
            <caption className="pb-3 text-left text-sm text-muted">{block.caption}</caption>
          )}
          <thead>
            <tr className="border-b border-border">
              {block.columns.map((col, i) => (
                <th key={`${col}-${i}`} scope="col" className="px-3 py-2 font-semibold">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r} className="border-b border-border/60">
                {row.map((cell, c) => (
                  <td key={c} className="px-3 py-2 align-top text-muted">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
