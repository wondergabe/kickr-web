import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isCmsOperator } from "@/lib/db/cmsOperator";
import { Container } from "@/components/ui/Container";
import { PageForm } from "../PageForm";

export const metadata = { title: "New page" };

export default async function NewCmsPage() {
  const supabase = await createClient();
  if (!(await isCmsOperator(supabase))) notFound();

  return (
    <Container className="py-10 sm:py-14">
      <Link href="/admin/cms" className="text-sm text-muted hover:text-foreground">
        ← All pages
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">New page</h1>
      <div className="mt-8 max-w-3xl">
        <PageForm />
      </div>
    </Container>
  );
}
