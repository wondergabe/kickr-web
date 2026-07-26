import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import type { RelatedLinksBlock } from "@/lib/cms/blocks/types";

/**
 * Links out to related pages. A real <nav> with real anchor text — "read more"
 * tells a crawler nothing, so the label carries the destination's subject.
 */
export function RelatedLinks({ block }: { block: RelatedLinksBlock }) {
  if (block.links.length === 0) return null;
  const heading = block.heading?.trim() || "More guides";

  return (
    <Section>
      <nav aria-label={heading}>
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {block.links.map((link, i) => (
            <li key={`${link.href}-${i}`}>
              <a href={link.href} className="block">
                <Card interactive>
                  <span className="font-semibold text-brand">{link.label}</span>
                </Card>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </Section>
  );
}
