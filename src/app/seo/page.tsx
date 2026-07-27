import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isCmsOperator } from "@/lib/db/cmsOperator";
import { getPageMeta, listFaqs, listPillars, listSpokes } from "@/lib/db/seo";
import { Container } from "@/components/ui/Container";
import { PageMetaForm } from "./PageMetaForm";
import { FaqEditor } from "./FaqEditor";
import { ResourcesEditor } from "./ResourcesEditor";
import { EDITABLE_PAGES } from "./editablePages";

export const metadata = { title: "SEO content" };

export default async function SeoAdminPage() {
  const supabase = await createClient();

  // Site-wide SEO content is operator-only — a facility manager (also a portal
  // admin) must never edit copy for pages outside their own venue.
  if (!(await isCmsOperator(supabase))) {
    notFound();
  }

  const [overrideEntries, homeFaqs, facilityFaqs, pillars, spokes] = await Promise.all([
    Promise.all(
      EDITABLE_PAGES.map(async (p) => [p.path, await getPageMeta(supabase, p.path)] as const),
    ),
    listFaqs(supabase, "home"),
    listFaqs(supabase, "facilities"),
    listPillars(supabase),
    listSpokes(supabase),
  ]);
  const overrides = Object.fromEntries(overrideEntries);

  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight">SEO content</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Edit page titles and descriptions, the home and facilities FAQs, and
        the /resources guides — changes go live on the site immediately.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-bold tracking-tight">Page titles &amp; descriptions</h2>
        <p className="mt-1 text-sm text-muted">
          Leave both fields blank to use the page&rsquo;s built-in default.
        </p>
        <div className="mt-4">
          <PageMetaForm pages={EDITABLE_PAGES} overrides={overrides} />
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold tracking-tight">Home FAQ</h2>
        <div className="mt-4">
          <FaqEditor group="home" faqs={homeFaqs} />
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold tracking-tight">Facilities FAQ</h2>
        <div className="mt-4">
          <FaqEditor group="facilities" faqs={facilityFaqs} />
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold tracking-tight">Guides (/resources)</h2>
        <div className="mt-4">
          <ResourcesEditor pillars={pillars} spokes={spokes} />
        </div>
      </section>
    </Container>
  );
}
