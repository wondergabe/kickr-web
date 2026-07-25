import { Section, Eyebrow } from "@/components/ui/Section";

/**
 * The top of every CMS page: the one <h1> on the page. Blocks only ever emit
 * <h2> and below, so this component owns the document's single top-level
 * heading — and the admin preview renders the same component, so the operator
 * sees the real heading hierarchy rather than a floating hero.
 *
 * `children` is the breadcrumb slot: the live page passes Breadcrumbs, the
 * preview passes nothing.
 */
export function CmsPageHeader({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <Section spacing="md">
      <div className="mx-auto max-w-3xl">
        {children}
        <Eyebrow>kickr</Eyebrow>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
      </div>
    </Section>
  );
}
