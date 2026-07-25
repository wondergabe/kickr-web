import sanitizeHtml from "sanitize-html";

/**
 * Sanitizes the WYSIWYG editor's HTML before it is persisted. The only author is
 * the operator (trusted), but this is defense-in-depth: it strips scripts, event
 * handlers, and disallowed tags so pasted-in content can never inject anything,
 * and it keeps exactly the element/attribute set the public renderer expects.
 *
 * Server-only (sanitize-html is a Node module) — import from server actions, not
 * client components.
 */
export function sanitizeCmsHtml(dirty: string): string {
  return sanitizeHtml(dirty ?? "", {
    allowedTags: [
      "h2",
      "h3",
      "h4",
      "p",
      "a",
      "ul",
      "ol",
      "li",
      "blockquote",
      "strong",
      "em",
      "code",
      "pre",
      "hr",
      "br",
      "img",
      "figure",
      "figcaption",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "width", "height"],
    },
    // Only http(s) links/images, plus mailto for links.
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    transformTags: {
      // Every outbound link opens safely and drops referrer/opener.
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          ...(attribs.href && /^https?:/i.test(attribs.href)
            ? { target: "_blank", rel: "noopener noreferrer nofollow" }
            : {}),
        },
      }),
    },
  });
}
