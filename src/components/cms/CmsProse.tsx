/**
 * Renders sanitized CMS body HTML with the site's prose styling. The HTML is
 * sanitized on save (src/lib/cms/sanitize.ts) to exactly the tag set styled
 * here, so `dangerouslySetInnerHTML` carries no injection risk. Bare tags are
 * styled via child selectors, matching the LegalPage approach.
 */
export function CmsProse({ html }: { html: string }) {
  return (
    <div
      className={[
        "space-y-5 leading-relaxed text-muted",
        "[&_a]:font-medium [&_a]:text-brand hover:[&_a]:text-brand-600 [&_a]:underline",
        "[&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:text-foreground",
        "[&_h3]:mt-8 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:text-foreground",
        "[&_h4]:mt-6 [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:text-foreground",
        "[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mt-1.5",
        "[&_strong]:font-semibold [&_strong]:text-foreground",
        "[&_blockquote]:border-l-4 [&_blockquote]:border-brand/30 [&_blockquote]:pl-4 [&_blockquote]:italic",
        "[&_img]:rounded-card [&_img]:my-6 [&_img]:max-w-full [&_img]:h-auto",
        "[&_figure]:my-6 [&_figcaption]:mt-2 [&_figcaption]:text-sm [&_figcaption]:text-secondary",
        "[&_code]:rounded [&_code]:bg-brand/8 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-sm",
        "[&_pre]:overflow-x-auto [&_pre]:rounded-card [&_pre]:bg-foreground/5 [&_pre]:p-4",
        "[&_hr]:my-8 [&_hr]:border-border",
        // Curated blocks — mobile-first, can't break the layout.
        "[&_.cms-callout]:my-6 [&_.cms-callout]:rounded-card [&_.cms-callout]:border [&_.cms-callout]:border-brand/20 [&_.cms-callout]:bg-brand/[0.06] [&_.cms-callout]:p-5 [&_.cms-callout>*]:mt-0",
        "[&_.cms-button]:mt-6 [&_.cms-button]:inline-flex [&_.cms-button]:items-center [&_.cms-button]:justify-center [&_.cms-button]:rounded-full [&_.cms-button]:bg-brand [&_.cms-button]:px-5 [&_.cms-button]:py-2.5 [&_.cms-button]:font-semibold [&_.cms-button]:text-white [&_.cms-button]:no-underline hover:[&_.cms-button]:bg-brand-600",
      ].join(" ")}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
