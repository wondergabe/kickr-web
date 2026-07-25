/*
 * One description of every block: its label in the "add block" menu, the shape
 * of a fresh instance, the fields the editor renders for it, and the one-line
 * summary shown when the block is collapsed.
 *
 * The editor reads this instead of hand-writing six bespoke forms — adding a
 * seventh block type means a renderer, a type, and an entry here.
 */
import {
  newBlockId,
  type Block,
  type BlockType,
  type FeatureGridBlock,
  type FaqBlock,
  type HeroBlock,
  type ImageTextBlock,
  type CtaBannerBlock,
  type RichTextBlock,
} from "./types";

// ── Field descriptors ────────────────────────────────────────────────────────

export type SelectOption = { value: string; label: string };

export type FieldDescriptor =
  | { key: string; kind: "text"; label: string; placeholder?: string; help?: string }
  | { key: string; kind: "textarea"; label: string; placeholder?: string; rows?: number }
  | { key: string; kind: "richtext"; label: string }
  | { key: string; kind: "image"; label: string; help?: string }
  | {
      key: string;
      kind: "select";
      label: string;
      options: readonly SelectOption[];
      /** Store the chosen value as a number (e.g. featureGrid columns). */
      numeric?: boolean;
    }
  | {
      key: string;
      kind: "list";
      label: string;
      addLabel: string;
      itemFields: readonly FieldDescriptor[];
      newItem: () => Record<string, unknown>;
    };

export type BlockDefinition = {
  label: string;
  /** One line in the add-block menu: what this block is for. */
  blurb: string;
  defaults: () => Block;
  fields: readonly FieldDescriptor[];
  /** Collapsed-row preview text. */
  summary: (block: Block) => string;
};

// The CTA pair repeats across hero / imageText — same wording everywhere.
const ctaFields: readonly FieldDescriptor[] = [
  { key: "ctaLabel", kind: "text", label: "Button label", placeholder: "Find a game" },
  {
    key: "ctaHref",
    kind: "text",
    label: "Button links to",
    placeholder: "/games or https://…",
    help: "A path on kickr (/games) or a full https:// link.",
  },
];

const ICON_HELP = "An emoji, or one of: calendar, bolt, users, card, refresh, chart, pin, pitch, map, heart, check.";

/** First non-empty string, trimmed to `max` — the collapsed-row summary helper. */
function preview(value: string | undefined, fallback: string, max = 60): string {
  const text = (value ?? "").trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Rough plain-text of a rich-text field, for the summary line only. */
function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

export const BLOCK_REGISTRY: Record<BlockType, BlockDefinition> = {
  hero: {
    label: "Hero",
    blurb: "Big opening statement with one button.",
    defaults: (): HeroBlock => ({
      id: newBlockId(),
      type: "hero",
      eyebrow: "",
      heading: "Pickup soccer, sorted",
      subheading: "",
      ctaLabel: "",
      ctaHref: "",
      imageUrl: "",
      align: "left",
    }),
    fields: [
      { key: "eyebrow", kind: "text", label: "Eyebrow (small label above)", placeholder: "kickr" },
      { key: "heading", kind: "text", label: "Heading" },
      { key: "subheading", kind: "textarea", label: "Sub-line", rows: 2 },
      ...ctaFields,
      { key: "imageUrl", kind: "image", label: "Image (optional)" },
      {
        key: "align",
        kind: "select",
        label: "Alignment",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Centered" },
        ],
      },
    ],
    summary: (b) => preview((b as HeroBlock).heading, "No heading yet"),
  },

  richText: {
    label: "Text",
    blurb: "A block of writing — headings, lists, links, images.",
    defaults: (): RichTextBlock => ({ id: newBlockId(), type: "richText", html: "" }),
    fields: [{ key: "html", kind: "richtext", label: "Text" }],
    summary: (b) => preview(stripTags((b as RichTextBlock).html), "Empty"),
  },

  featureGrid: {
    label: "Feature grid",
    blurb: "A row of cards — one point each.",
    defaults: (): FeatureGridBlock => ({
      id: newBlockId(),
      type: "featureGrid",
      heading: "",
      columns: 3,
      items: [
        { icon: "calendar", title: "Games that run", text: "Every game has enough players before you show up." },
      ],
    }),
    fields: [
      { key: "heading", kind: "text", label: "Heading (optional)" },
      {
        key: "columns",
        kind: "select",
        label: "Cards per row (desktop)",
        numeric: true,
        options: [
          { value: "2", label: "2" },
          { value: "3", label: "3" },
          { value: "4", label: "4" },
        ],
      },
      {
        key: "items",
        kind: "list",
        label: "Cards",
        addLabel: "Add card",
        newItem: () => ({ icon: "", title: "", text: "" }),
        itemFields: [
          { key: "icon", kind: "text", label: "Icon", placeholder: "calendar", help: ICON_HELP },
          { key: "title", kind: "text", label: "Title" },
          { key: "text", kind: "textarea", label: "Text", rows: 2 },
        ],
      },
    ],
    summary: (b) => {
      const grid = b as FeatureGridBlock;
      const n = grid.items.length;
      const count = `${n} card${n === 1 ? "" : "s"}`;
      return grid.heading?.trim() ? `${preview(grid.heading, "")} · ${count}` : count;
    },
  },

  imageText: {
    label: "Image + text",
    blurb: "A picture beside a paragraph. Stacks on phones.",
    defaults: (): ImageTextBlock => ({
      id: newBlockId(),
      type: "imageText",
      imageUrl: "",
      imagePosition: "left",
      heading: "",
      html: "",
      ctaLabel: "",
      ctaHref: "",
    }),
    fields: [
      { key: "imageUrl", kind: "image", label: "Image" },
      {
        key: "imagePosition",
        kind: "select",
        label: "Image side (desktop)",
        options: [
          { value: "left", label: "Left" },
          { value: "right", label: "Right" },
        ],
      },
      { key: "heading", kind: "text", label: "Heading (optional)" },
      { key: "html", kind: "richtext", label: "Text" },
      ...ctaFields,
    ],
    summary: (b) => {
      const it = b as ImageTextBlock;
      return preview(it.heading || stripTags(it.html), "No text yet");
    },
  },

  ctaBanner: {
    label: "Call to action",
    blurb: "A brand-green band that asks for one thing.",
    defaults: (): CtaBannerBlock => ({
      id: newBlockId(),
      type: "ctaBanner",
      heading: "Ready to play?",
      subheading: "",
      ctaLabel: "Get the app",
      ctaHref: "/download",
    }),
    fields: [
      { key: "heading", kind: "text", label: "Heading" },
      { key: "subheading", kind: "textarea", label: "Sub-line", rows: 2 },
      { key: "ctaLabel", kind: "text", label: "Button label" },
      {
        key: "ctaHref",
        kind: "text",
        label: "Button links to",
        placeholder: "/download or https://…",
        help: "A path on kickr (/download) or a full https:// link.",
      },
    ],
    summary: (b) => preview((b as CtaBannerBlock).heading, "No heading yet"),
  },

  faq: {
    label: "FAQ",
    blurb: "Questions and answers in the site's accordion.",
    defaults: (): FaqBlock => ({
      id: newBlockId(),
      type: "faq",
      heading: "Common questions",
      items: [{ q: "", a: "" }],
    }),
    fields: [
      { key: "heading", kind: "text", label: "Heading (optional)" },
      {
        key: "items",
        kind: "list",
        label: "Questions",
        addLabel: "Add question",
        newItem: () => ({ q: "", a: "" }),
        itemFields: [
          { key: "q", kind: "text", label: "Question" },
          { key: "a", kind: "textarea", label: "Answer", rows: 3 },
        ],
      },
    ],
    summary: (b) => {
      const n = (b as FaqBlock).items.length;
      return `${n} question${n === 1 ? "" : "s"}`;
    },
  },
};

/** The add-block menu, in the order an operator most often reaches for them. */
export const BLOCK_MENU: readonly { type: BlockType; label: string; blurb: string }[] = (
  ["hero", "richText", "featureGrid", "imageText", "ctaBanner", "faq"] as const
).map((type) => ({
  type,
  label: BLOCK_REGISTRY[type].label,
  blurb: BLOCK_REGISTRY[type].blurb,
}));
