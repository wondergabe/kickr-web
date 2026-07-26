"use client";

/*
 * The small controls the CMS admin screens share. One definition each, so the
 * page form, the rich-text editor and the block builder can't drift into three
 * slightly different greys.
 */

export const inputCls =
  "w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

/** Pill toggle — Edit/Preview, Mobile/Desktop. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex items-center gap-1 rounded-lg border border-border p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={[
            "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            value === option.value ? "bg-brand text-white" : "text-muted hover:text-foreground",
          ].join(" ")}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Compact icon-sized control used on block rows and repeatable list rows. */
export function RowButton({
  label,
  onClick,
  disabled,
  danger = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Destructive actions go red on hover, so delete never looks like duplicate. */
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={[
        "inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-sm",
        "text-muted transition-colors disabled:opacity-30 disabled:hover:bg-transparent",
        danger ? "hover:bg-red-50 hover:text-red-700" : "hover:bg-brand/10 hover:text-brand",
      ].join(" ")}
    >
      {children}
    </button>
  );
}
