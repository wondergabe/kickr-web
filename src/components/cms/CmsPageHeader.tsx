import { Section, Eyebrow } from "@/components/ui/Section";
import { Container } from "@/components/ui/Container";

/**
 * The top of every CMS page. It owns the document's single top-level heading —
 * unless the body already brought one (see lib/cms/blocks/outline), in which
 * case it steps back to a breadcrumb bar and lets the operator's markup be the
 * page. Design-system blocks only ever emit <h2> and below, so those pages
 * always take their <h1> from here.
 *
 * The admin preview renders this same component with the same `showTitle`, so
 * the operator sees the real heading hierarchy rather than a floating hero.
 *
 * `children` is the breadcrumb slot: the live page passes Breadcrumbs, the
 * preview passes nothing.
 */
export function CmsPageHeader({
  title,
  spacing = "md",
  showTitle = true,
  children,
}: {
  title: string;
  /** Built pages pass "sm" — their first block brings its own generous top padding. */
  spacing?: "sm" | "md";
  /** False when the page body supplies its own <h1>. */
  showTitle?: boolean;
  children?: React.ReactNode;
}) {
  // Heading handed over: no band and no eyebrow — it labels a title that isn't
  // here — just enough top padding to seat the breadcrumbs. They sit on the
  // container's own left rail rather than the centred max-w-3xl the title uses,
  // because that rail is the one thing the header and the operator's markup are
  // guaranteed to share: the header can't know how wide their column is. The
  // first block brings the space below them.
  if (!showTitle) {
    if (!children) return null;
    return (
      <Container>
        <div className="pt-8">{children}</div>
      </Container>
    );
  }

  return (
    <Section spacing={spacing}>
      <div className="mx-auto max-w-3xl">
        {children}
        <Eyebrow>kickr</Eyebrow>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
      </div>
    </Section>
  );
}
