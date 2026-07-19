import { Section, Eyebrow } from "@/components/ui/Section";

/**
 * Shared shell for the legal/support pages — narrow measure, consistent prose
 * styling. Content is passed as children and styled via child selectors so each
 * page stays plain, readable JSX.
 */
export function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated?: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <Section spacing="md">
      <div className="mx-auto max-w-3xl">
        <Eyebrow>Legal</Eyebrow>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
          {title}
        </h1>
        {updated && (
          <p className="mt-3 text-sm text-secondary">Last updated {updated}</p>
        )}
        {intro && <p className="mt-6 text-lg text-muted">{intro}</p>}
        <div className="mt-10 space-y-5 leading-relaxed text-muted [&_a]:font-medium [&_a]:text-brand hover:[&_a]:text-brand-600 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:text-foreground [&_li]:mt-1.5 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-6">
          {children}
        </div>
      </div>
    </Section>
  );
}
