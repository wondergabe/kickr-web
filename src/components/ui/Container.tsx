import { cn } from "@/lib/cn";

/**
 * Centered page-width wrapper. One place owns the max-width + horizontal gutter
 * so every section on the site lines up on the same vertical rails.
 */
export function Container({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-6", className)}>
      {children}
    </div>
  );
}
