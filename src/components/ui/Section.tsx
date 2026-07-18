import { cn } from "@/lib/cn";
import { Container } from "./Container";

type SectionProps = {
  id?: string;
  /** Vertical rhythm. `md` is the site default; `lg` for hero-adjacent blocks. */
  spacing?: "sm" | "md" | "lg";
  /** Set false to lay out full-bleed children yourself (skips the Container). */
  bleed?: boolean;
  className?: string;
  containerClassName?: string;
  children: React.ReactNode;
};

const spacingClass: Record<NonNullable<SectionProps["spacing"]>, string> = {
  sm: "py-12 sm:py-16",
  md: "py-16 sm:py-24",
  lg: "py-20 sm:py-28",
};

/**
 * A vertical band of the page. Owns section-level vertical rhythm and
 * (by default) wraps its children in a Container so content stays on-rail.
 */
export function Section({
  id,
  spacing = "md",
  bleed = false,
  className,
  containerClassName,
  children,
}: SectionProps) {
  return (
    <section id={id} className={cn(spacingClass[spacing], className)}>
      {bleed ? children : <Container className={containerClassName}>{children}</Container>}
    </section>
  );
}

/** Small eyebrow label used above section headings. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-sm font-semibold uppercase tracking-wide text-brand">
      {children}
    </span>
  );
}
