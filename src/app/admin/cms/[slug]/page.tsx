import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isCmsOperator } from "@/lib/db/cmsOperator";
import { getPage } from "@/lib/db/cms";
import { Container } from "@/components/ui/Container";
import { PageForm } from "../PageForm";

export const metadata = { title: "Edit page" };

export default async function EditCmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  if (!(await isCmsOperator(supabase))) notFound();

  // Operator sees drafts too (get_cms_page returns them to the operator).
  const page = await getPage(supabase, slug);
  if (!page) notFound();

  return (
    <Container className="py-10 sm:py-14">
      <Link href="/admin/cms" className="text-sm text-muted hover:text-foreground">
        ← All pages
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">Edit page</h1>
      <div className="mt-8 max-w-3xl">
        <PageForm page={page} />
      </div>
    </Container>
  );
}
