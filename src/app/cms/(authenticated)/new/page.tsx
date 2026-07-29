import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isCmsOperator } from "@/lib/db/cmsOperator";
import { getPage } from "@/lib/db/cms";
import { DEFAULT_TEMPLATE_SLUG, seedBlocksFromTemplate } from "@/lib/cms/templates";
import { Container } from "@/components/ui/Container";
import { PageForm } from "../PageForm";

export const metadata = { title: "New page" };

export default async function NewCmsPage() {
  const supabase = await createClient();
  if (!(await isCmsOperator(supabase))) notFound();

  // A missing or emptied template is not an error — it just means a blank page,
  // which is exactly what this screen did before templates existed.
  const template = await getPage(supabase, DEFAULT_TEMPLATE_SLUG).catch(() => null);
  const initialBlocks = template ? seedBlocksFromTemplate(template.bodyJson) : [];

  return (
    <Container className="py-10 sm:py-14">
      <Link href="/cms" className="text-sm text-muted hover:text-foreground">
        ← All pages
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">New page</h1>
      {initialBlocks.length > 0 && (
        <p className="mt-2 text-sm text-muted">
          Started from{" "}
          <Link href={`/cms/${DEFAULT_TEMPLATE_SLUG}`} className="text-brand hover:underline">
            {template?.templateLabel || "the standard template"}
          </Link>
          . Replace the placeholder copy, or delete any block you don&apos;t need.
        </p>
      )}
      <div className="mt-8 max-w-3xl">
        <PageForm initialBlocks={initialBlocks} />
      </div>
    </Container>
  );
}
