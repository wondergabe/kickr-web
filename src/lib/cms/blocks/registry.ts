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
  type QuickAnswerBlock,
  type DataTableBlock,
  type StepsBlock,
  type StatCalloutBlock,
  type RelatedLinksBlock,
  type ProsConsBlock,
  type CustomHtmlBlock,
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
  | {
      key: string;
      kind: "textarea";
      label: string;
      placeholder?: string;
      rows?: number;
      /** Monospace — for hand-written code, not prose. */
      mono?: boolean;
    }
  | { key: string; kind: "richtext"; label: string }
  /** Block-level only: edits `columns` and `rows` together. Not valid in a list. */
  | { key: string; kind: "table"; label: string }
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
  quickAnswer: {
    label: "Quick answer",
    blurb: "The one-paragraph answer search engines quote. Put it first.",
    defaults: (): QuickAnswerBlock => ({ id: newBlockId(), type: "quickAnswer", text: "" }),
    fields: [
      {
        key: "text",
        kind: "textarea",
        label: "The answer, in one or two plain sentences",
        rows: 3,
        placeholder: "Indoor pickup soccer in Denver runs year-round, most nights from 6pm.",
      },
    ],
    summary: (b) => preview((b as QuickAnswerBlock).text, "No answer yet"),
  },

  dataTable: {
    label: "Table",
    blurb: "Rows and columns of real data — prices, times, comparisons.",
    defaults: (): DataTableBlock => ({
      id: newBlockId(),
      type: "dataTable",
      caption: "",
      columns: ["", "", ""],
      rows: [["", "", ""]],
    }),
    fields: [
      { key: "caption", kind: "text", label: "Caption (optional)" },
      { key: "columns", kind: "table", label: "Table" },
    ],
    summary: (b) => {
      const t = b as DataTableBlock;
      const rows = `${t.rows.length} row${t.rows.length === 1 ? "" : "s"}`;
      return t.caption?.trim() ? `${preview(t.caption, "")} · ${rows}` : rows;
    },
  },

  steps: {
    label: "Steps",
    blurb: "A numbered how-to. Renders as a real ordered list.",
    defaults: (): StepsBlock => ({
      id: newBlockId(),
      type: "steps",
      heading: "",
      items: [{ title: "", text: "" }],
    }),
    fields: [
      { key: "heading", kind: "text", label: "Heading (optional)" },
      {
        key: "items",
        kind: "list",
        label: "Steps",
        addLabel: "Add step",
        newItem: () => ({ title: "", text: "" }),
        itemFields: [
          { key: "title", kind: "text", label: "Step title" },
          { key: "text", kind: "textarea", label: "Detail", rows: 2 },
        ],
      },
    ],
    summary: (b) => {
      const n = (b as StepsBlock).items.length;
      return `${n} step${n === 1 ? "" : "s"}`;
    },
  },

  statCallout: {
    label: "Stat",
    blurb: "One big number with its source.",
    defaults: (): StatCalloutBlock => ({
      id: newBlockId(),
      type: "statCallout",
      value: "",
      label: "",
      sourceName: "",
      sourceUrl: "",
    }),
    fields: [
      { key: "value", kind: "text", label: "The number", placeholder: "68%" },
      { key: "label", kind: "textarea", label: "What it means", rows: 2 },
      { key: "sourceName", kind: "text", label: "Source name (optional)" },
      {
        key: "sourceUrl",
        kind: "text",
        label: "Source link (optional)",
        placeholder: "https://…",
        help: "Only shows once the source has a name to link.",
      },
    ],
    summary: (b) => preview((b as StatCalloutBlock).value, "No number yet"),
  },

  relatedLinks: {
    label: "Related links",
    blurb: "Send readers to your other guides.",
    defaults: (): RelatedLinksBlock => ({
      id: newBlockId(),
      type: "relatedLinks",
      heading: "More guides",
      links: [{ label: "", href: "" }],
    }),
    fields: [
      { key: "heading", kind: "text", label: "Heading (optional)" },
      {
        key: "links",
        kind: "list",
        label: "Links",
        addLabel: "Add link",
        newItem: () => ({ label: "", href: "" }),
        itemFields: [
          {
            key: "label",
            kind: "text",
            label: "Link text",
            help: "Describe the destination — never “read more”.",
          },
          { key: "href", kind: "text", label: "Links to", placeholder: "/how-it-works" },
        ],
      },
    ],
    summary: (b) => {
      const n = (b as RelatedLinksBlock).links.length;
      return `${n} link${n === 1 ? "" : "s"}`;
    },
  },

  prosCons: {
    label: "Pros and cons",
    blurb: "Two columns of bullets, for comparison posts.",
    defaults: (): ProsConsBlock => ({
      id: newBlockId(),
      type: "prosCons",
      prosHeading: "Pros",
      pros: [],
      consHeading: "Cons",
      cons: [],
    }),
    fields: [
      { key: "prosHeading", kind: "text", label: "Left heading" },
      { key: "pros", kind: "textarea", label: "Left bullets — one per line", rows: 4 },
      { key: "consHeading", kind: "text", label: "Right heading" },
      { key: "cons", kind: "textarea", label: "Right bullets — one per line", rows: 4 },
    ],
    summary: (b) => {
      const pc = b as ProsConsBlock;
      return `${pc.pros.length} vs ${pc.cons.length} points`;
    },
  },

  customHtml: {
    label: "Custom HTML",
    blurb: "Your own markup and styles, for anything the blocks can't do.",
    defaults: (): CustomHtmlBlock => ({
      id: newBlockId(),
      type: "customHtml",
      html: "",
      css: "",
      width: "content",
    }),
    fields: [
      { key: "html", kind: "textarea", label: "HTML", rows: 12, mono: true },
      {
        key: "css",
        kind: "textarea",
        label: "CSS — scoped to this block, so plain selectors are safe",
        rows: 8,
        mono: true,
      },
      {
        key: "width",
        kind: "select",
        label: "Width",
        options: [
          { value: "content", label: "Content column" },
          { value: "full", label: "Full width — edge to edge" },
        ],
      },
    ],
    summary: (b) => preview(stripTags((b as CustomHtmlBlock).html), "Empty"),
  },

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

/** Add-block menu order — how often an operator reaches for each one. */
export const BLOCK_ORDER = [
  "quickAnswer",
  "hero",
  "richText",
  "featureGrid",
  "steps",
  "dataTable",
  "prosCons",
  "statCallout",
  "imageText",
  "ctaBanner",
  "faq",
  "relatedLinks",
  // Last: the exception, not the default reach.
  "customHtml",
] as const satisfies readonly BlockType[];
