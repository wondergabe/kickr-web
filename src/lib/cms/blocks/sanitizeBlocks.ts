/*
 * The gate every page body passes through on save. The only author is the
 * operator, so this is not about untrusted users — it is about making a stored
 * page *structurally* incapable of breaking the site: no unknown block types, no
 * `javascript:` hrefs, no rich text outside the existing allowlist, no block
 * that renders as an empty band because a required field was left blank.
 *
 * Anything that can't be repaired is dropped rather than half-saved: a block the
 * operator can see is missing beats a block that silently renders wrong.
 *
 * Server-only (pulls in sanitize-html via sanitize.ts) — call it from the server
 * action, never from a client component.
 */
import { sanitizeCmsHtml } from "../sanitize";
import {
  isBlockType,
  newBlockId,
  type Block,
  type FeatureItem,
} from "./types";

/** A page with more bands than this is a mistake, not a page. */
const MAX_BLOCKS = 60;
const MAX_ITEMS = 24;
/** Generous caps — long enough for real copy, short enough to bound a row. */
const MAX_SHORT = 300;
const MAX_LONG = 2000;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Plain-text field: tags stripped, collapsed, trimmed, length-capped. */
function text(value: unknown, max = MAX_SHORT): string {
  if (typeof value !== "string") return "";
  const flat = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return flat.slice(0, max);
}

/**
 * A link the site is willing to render: an internal path, an http(s) URL, or a
 * mailto:. Everything else — `javascript:`, `data:`, protocol-relative `//evil`
 * — becomes null and takes its button with it.
 */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const href = value.trim();
  if (!href) return null;
  if (href.startsWith("//")) return null;
  if (href.startsWith("/")) return href.slice(0, MAX_SHORT);
  if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) return href.slice(0, MAX_SHORT);
  return null;
}

/** Images must be fetchable over http(s) — no paths, no data: payloads. */
export function safeImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = value.trim();
  return /^https?:\/\//i.test(url) ? url.slice(0, MAX_SHORT) : null;
}

/** A CTA is all-or-nothing: a label with a dead href renders as a broken button. */
function cta(rec: Record<string, unknown>): { ctaLabel: string; ctaHref: string } | null {
  const label = text(rec.ctaLabel, 80);
  const href = safeHref(rec.ctaHref);
  return label && href ? { ctaLabel: label, ctaHref: href } : null;
}

function id(rec: Record<string, unknown>): string {
  return typeof rec.id === "string" && rec.id.trim() ? rec.id.trim().slice(0, 64) : newBlockId();
}

function listOf(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_ITEMS).map(asRecord).filter((r): r is Record<string, unknown> => !!r);
}

/** One block in, one clean block out — or null if it can't render meaningfully. */
function sanitizeBlock(input: unknown): Block | null {
  const rec = asRecord(input);
  if (!rec || !isBlockType(rec.type)) return null;

  switch (rec.type) {
    case "hero": {
      const heading = text(rec.heading);
      if (!heading) return null;
      const pair = cta(rec);
      const image = safeImageUrl(rec.imageUrl);
      return {
        id: id(rec),
        type: "hero",
        heading,
        align: rec.align === "center" ? "center" : "left",
        ...(text(rec.eyebrow, 60) ? { eyebrow: text(rec.eyebrow, 60) } : {}),
        ...(text(rec.subheading, MAX_LONG) ? { subheading: text(rec.subheading, MAX_LONG) } : {}),
        ...(pair ?? {}),
        ...(image ? { imageUrl: image } : {}),
      };
    }

    case "richText": {
      const html = sanitizeCmsHtml(typeof rec.html === "string" ? rec.html : "");
      // TipTap's empty document is "<p></p>" — an empty band, not content.
      if (!html.replace(/<[^>]*>/g, "").trim() && !/<img/i.test(html)) return null;
      return { id: id(rec), type: "richText", html };
    }

    case "featureGrid": {
      const items: FeatureItem[] = listOf(rec.items)
        .map((item) => ({
          title: text(item.title, 120),
          text: text(item.text, MAX_LONG),
          ...(text(item.icon, 40) ? { icon: text(item.icon, 40) } : {}),
        }))
        .filter((item) => !!item.title);
      if (items.length === 0) return null;
      const columns = rec.columns === 2 || rec.columns === 4 ? rec.columns : 3;
      return {
        id: id(rec),
        type: "featureGrid",
        columns,
        items,
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
      };
    }

    case "imageText": {
      const imageUrl = safeImageUrl(rec.imageUrl);
      if (!imageUrl) return null;
      const html = sanitizeCmsHtml(typeof rec.html === "string" ? rec.html : "");
      const pair = cta(rec);
      return {
        id: id(rec),
        type: "imageText",
        imageUrl,
        imagePosition: rec.imagePosition === "right" ? "right" : "left",
        html,
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
        ...(pair ?? {}),
      };
    }

    case "ctaBanner": {
      const heading = text(rec.heading);
      const pair = cta(rec);
      // The whole block *is* the call to action — without one there's nothing to render.
      if (!heading || !pair) return null;
      return {
        id: id(rec),
        type: "ctaBanner",
        heading,
        ...pair,
        ...(text(rec.subheading, MAX_LONG) ? { subheading: text(rec.subheading, MAX_LONG) } : {}),
      };
    }

    case "faq": {
      const items = listOf(rec.items)
        .map((item) => ({ q: text(item.q, MAX_SHORT), a: text(item.a, MAX_LONG) }))
        .filter((item) => !!item.q && !!item.a);
      if (items.length === 0) return null;
      return {
        id: id(rec),
        type: "faq",
        items,
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
      };
    }
  }
}

/** Sanitize a whole page body. Accepts anything; returns only renderable blocks. */
export function sanitizeBlocks(input: unknown): Block[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, MAX_BLOCKS)
    .map(sanitizeBlock)
    .filter((b): b is Block => b !== null);
}

/** Parse the editor's hidden JSON field, then sanitize it. Bad JSON → empty page. */
export function parseAndSanitizeBlocks(json: string): Block[] {
  try {
    return sanitizeBlocks(JSON.parse(json || "[]"));
  } catch {
    return [];
  }
}
