import { cn } from "@/lib/cn";

export type Column = {
  /** Matches a key on each row object. */
  key: string;
  header: React.ReactNode;
  align?: "left" | "right" | "center";
  /** Render this column's cell as a row header (`<th scope="row">`) — use for the
   *  first, identifying column (facility name, plan name, …). */
  rowHeader?: boolean;
  /** Right-align and use tabular figures — for prices, counts, times. */
  numeric?: boolean;
};

export type Row = Record<string, React.ReactNode>;

function alignClass(c: Column) {
  const a = c.align ?? (c.numeric ? "right" : "left");
  return a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left";
}

/**
 * A real, semantic data table — `<table>/<thead>/<tbody>` with `scope`d headers,
 * wrapped in a horizontal-scroll container for mobile. This is the canonical way
 * specs/prices/schedules render on the site: extractable by AI engines, never a
 * card grid or an image. Style it; never restructure it.
 */
export function DataTable({
  columns,
  rows,
  caption,
  captionSrOnly = false,
  className,
}: {
  columns: Column[];
  rows: Row[];
  /** A short summary of the table — read by screen readers and AI crawlers. */
  caption?: string;
  /** Keep the caption in the DOM for a11y but hide it visually. */
  captionSrOnly?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-card border border-border bg-card shadow-soft",
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-sm">
        {caption && (
          <caption
            className={cn(
              "px-4 pt-4 text-left text-sm text-muted",
              captionSrOnly && "sr-only",
            )}
          >
            {caption}
          </caption>
        )}
        <thead>
          <tr className="border-b border-border">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  "whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted",
                  alignClass(c),
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={ri}
              className="border-b border-border/60 transition-colors last:border-0 hover:bg-brand/[0.03]"
            >
              {columns.map((c) => {
                const base = cn(
                  "px-4 py-3 align-middle",
                  alignClass(c),
                  c.numeric && "tabular-nums",
                );
                return c.rowHeader ? (
                  <th
                    key={c.key}
                    scope="row"
                    className={cn(base, "font-semibold text-foreground")}
                  >
                    {row[c.key]}
                  </th>
                ) : (
                  <td key={c.key} className={cn(base, "text-foreground/80")}>
                    {row[c.key]}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
