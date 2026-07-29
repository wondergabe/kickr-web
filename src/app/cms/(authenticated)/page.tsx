import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isCmsOperator } from "@/lib/db/cmsOperator";
import { listAllPages } from "@/lib/db/cms";
import { cmsPagePath } from "@/lib/cms/path";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export const metadata = { title: "Pages" };

export default async function CmsListPage() {
  const supabase = await createClient();
  if (!(await isCmsOperator(supabase))) notFound();

  const all = await listAllPages(supabase);
  // Templates are scaffolding for new pages, not content. Listing them inline
  // means the operator scrolls past a page that isn't a page.
  const pages = all.filter((p) => !p.isTemplate);
  const templates = all.filter((p) => p.isTemplate);

  return (
    <Container className="py-10 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pages</h1>
          <p className="mt-2 text-muted">
            Create and publish standalone pages at any URL. Published pages go
            live immediately.
          </p>
        </div>
        <Button href="/cms/new">New page</Button>
      </div>

      {pages.length === 0 ? (
        <div className="mt-8 rounded-card border border-dashed border-border p-8 text-center">
          <p className="text-muted">No pages yet.</p>
          <div className="mt-4">
            <Button href="/cms/new">Create your first page</Button>
          </div>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-border/70 overflow-hidden rounded-card border border-border bg-card">
          {pages.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/cms/${p.slug}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-brand/[0.03]"
              >
                <div>
                  <span className="font-semibold text-foreground">{p.title}</span>
                  <span className="ml-2 text-sm text-secondary">
                    {cmsPagePath(p.category, p.slug)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {p.status === "published" ? (
                    <Badge>Published</Badge>
                  ) : (
                    <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted">
                      Draft
                    </span>
                  )}
                  <span className="text-xs text-secondary">
                    {new Date(p.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {templates.length > 0 && (
        <section className="mt-10">
          <h2 className="text-sm font-semibold text-foreground">Templates</h2>
          <p className="mt-1 text-sm text-muted">
            Every new page starts from the standard template. Edit it here and the
            change applies to the next page you create.
          </p>
          <ul className="mt-4 divide-y divide-border/70 overflow-hidden rounded-card border border-border bg-card">
            {templates.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/cms/${t.slug}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-brand/[0.03]"
                >
                  <span className="font-semibold text-foreground">
                    {t.templateLabel || t.title}
                  </span>
                  <span className="text-xs text-secondary">
                    {new Date(t.updatedAt).toLocaleDateString()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Container>
  );
}
