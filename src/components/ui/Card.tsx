import { cn } from "@/lib/cn";

type CardProps = {
  as?: "div" | "article" | "li";
  /** Add a subtle lift on hover — for cards that are links or feel interactive. */
  interactive?: boolean;
  className?: string;
  children: React.ReactNode;
};

/**
 * White squircle surface with the site's soft shadow — the iOS card, on web.
 */
export function Card({
  as: Tag = "div",
  interactive = false,
  className,
  children,
}: CardProps) {
  return (
    <Tag
      className={cn(
        "rounded-card bg-card p-6 shadow-soft",
        interactive &&
          "transition-transform duration-200 hover:-translate-y-0.5",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/**
 * Rounded tinted icon tile used at the top of feature cards.
 * Accepts an emoji or an SVG child.
 */
export function IconTile({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/12 text-2xl text-brand",
        className,
      )}
    >
      {children}
    </div>
  );
}
