/*
 * The operator's own JSON-LD — parsed on save so a typo is caught in the editor
 * rather than shipped as a broken script tag, and inspected so the SEO panel can
 * warn when it duplicates a graph the route already emits.
 *
 * Pure: the editor and the save action both run it.
 */

export type ParseResult =
  | { ok: true; value: unknown }
  | { ok: false; error: string };

/** Blank is absent, not invalid — an empty field must not block a save. */
export function parseJsonLd(text: string): ParseResult {
  if (!text.trim()) return { ok: true, value: null };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid JSON." };
  }
  if (value === null || typeof value !== "object") {
    return { ok: false, error: "JSON-LD must be an object or an array of objects." };
  }
  return { ok: true, value };
}

/**
 * Every `@type` in the value, including inside `@graph` — the shape most people
 * paste. Used only to warn about duplication, so it is deliberately shallow:
 * one level of array or graph, not a full walk.
 */
export function jsonLdTypes(value: unknown): string[] {
  const nodes = toNodes(value);
  return nodes.flatMap((n) => {
    const t = n["@type"];
    // A node can legitimately carry more than one type ("@type": ["Article",
    // "BlogPosting"]) — collect every string entry, not just a bare string.
    if (typeof t === "string") return [t];
    if (Array.isArray(t)) return t.filter((s): s is string => typeof s === "string");
    return [];
  });
}

function toNodes(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.filter(isRecord);
  if (!isRecord(value)) return [];
  if (Array.isArray(value["@graph"])) return value["@graph"].filter(isRecord);
  return [value];
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
