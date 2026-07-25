import { Section } from "@/components/ui/Section";
import { Card, IconTile } from "@/components/ui/Card";
import {
  IconCalendarCheck,
  IconBolt,
  IconUsers,
  IconCard,
  IconRefresh,
  IconChart,
  IconPin,
  IconPitch,
  IconMap,
  IconHeart,
  IconCheck,
} from "@/components/ui/icons";
import type { FeatureGridBlock } from "@/lib/cms/blocks/types";

/**
 * The icon keys the editor offers. Anything else in the field is treated as an
 * emoji and rendered as-is — an escape hatch that still can't break the tile.
 */
export const FEATURE_ICONS = {
  calendar: IconCalendarCheck,
  bolt: IconBolt,
  users: IconUsers,
  card: IconCard,
  refresh: IconRefresh,
  chart: IconChart,
  pin: IconPin,
  pitch: IconPitch,
  map: IconMap,
  heart: IconHeart,
  check: IconCheck,
} as const;

export type FeatureIconKey = keyof typeof FEATURE_ICONS;

function FeatureIcon({ icon }: { icon: string }) {
  const Icon = FEATURE_ICONS[icon as FeatureIconKey];
  return <IconTile>{Icon ? <Icon /> : icon}</IconTile>;
}

// Written out rather than interpolated so Tailwind's scanner actually sees them.
const columnClass: Record<FeatureGridBlock["columns"], string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

/** A row of feature cards — one per column on phones, `columns` on desktop. */
export function FeatureGrid({ block }: { block: FeatureGridBlock }) {
  if (block.items.length === 0) return null;

  return (
    <Section>
      {block.heading && (
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{block.heading}</h2>
      )}
      <div
        className={[
          "grid gap-5",
          columnClass[block.columns] ?? columnClass[3],
          block.heading ? "mt-8" : "",
        ].join(" ")}
      >
        {block.items.map((item, i) => (
          <Card key={`${item.title}-${i}`}>
            {item.icon && <FeatureIcon icon={item.icon} />}
            <h3 className={`text-lg font-semibold ${item.icon ? "mt-4" : ""}`}>{item.title}</h3>
            <p className="mt-2 leading-relaxed text-muted">{item.text}</p>
          </Card>
        ))}
      </div>
    </Section>
  );
}
