/**
 * Alternatives to one practice product: the products that do the same job.
 *
 * One list in one stated order (how closely each fits what the product is
 * used for, then how complete its record is), each with what it is and what
 * it costs for one clinician from the cost engine that prices the practice
 * landscape. No ranks, no "best for" verdicts, no switching timelines HeyPsych
 * has no record of, and no vendor pays to appear. Deciding for a particular
 * practice is Practice Architect's job, one link away.
 */

import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { siteConfig } from "@/lib/config/site";
import { ClinicianToolService, type ClinicianToolV4 } from "@/lib/tools/clinician-tool-service";
import { SCHEMA_TO_TAXONOMY_CATEGORY } from "@/lib/schemas/clinician-tool-v4";
import { isSensibleAlternative, rankAlternatives } from "@/lib/tools/alternatives";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { buildLandscape, type Landscape } from "@/domains/landscape/landscape";
import { formatCents } from "@/domains/tools/clinician-experience/format";
import { BUTTON, CONTAINER } from "@/components/care/tones";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const tools = await ClinicianToolService.loadClinicianTools();
  return tools.map((tool) => ({ slug: tool.slug }));
}

const CATEGORY_LABEL: Record<string, string> = {
  "ehr-practice-management": "EHR and practice management",
  "ai-scribe-documentation": "AI scribes and documentation",
  "billing-rcm": "Billing",
  "telehealth-communication": "Telehealth",
  "provider-networks": "Provider networks",
  "measurement-dtx": "Measurement",
};
const categoryLabel = (c: string) => CATEGORY_LABEL[c] ?? c.replace(/-/g, " ");
const jobOf = (t: Pick<ClinicianToolV4, "primary_category">) => SCHEMA_TO_TAXONOMY_CATEGORY[t.primary_category] || t.primary_category;
const profileHref = (t: ClinicianToolV4) => `/tools/for-clinicians/${jobOf(t)}/${t.slug}`;

async function alternativesFor(tool: ClinicianToolV4) {
  const pool = await ClinicianToolService.getByCategory(tool.primary_category);
  return rankAlternatives(tool, pool).filter((t) => isSensibleAlternative(t, tool));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = await ClinicianToolService.getBySlug(slug);
  if (!tool) return { title: "Alternatives" };
  const count = (await alternativesFor(tool)).length;
  const title = `${tool.name} alternatives for mental health practices`;
  const description = `Practice software that does the same job as ${tool.name}: what each one is, what it costs for one clinician, and how to compare them for your own practice. No vendor pays to appear.`;
  const url = `${siteConfig.url}/tools/alternatives/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title, description, url, type: "website" },
    // Fewer than three alternatives is too thin to stand as its own page.
    robots: count >= 3 ? undefined : { index: false, follow: true },
  };
}

/** One clinician's monthly price from the cost engine; an unknown price is named, never $0. */
function priceLine(landscape: Landscape, slug: string): string {
  const p = landscape.products[slug];
  if (p?.monthlyCents === 0) return "A free plan for one clinician";
  if (p?.monthlyCents != null) return `From ${formatCents(p.monthlyCents)} a month for one clinician`;
  return p?.priceNote === "quote" ? "Price by quote" : "Price not published";
}

export default async function AlternativesPage({ params }: PageProps) {
  const { slug } = await params;
  const tool = await ClinicianToolService.getBySlug(slug);
  if (!tool) notFound();

  const [alternatives, { metadataMap, displayMap }, allTools] = await Promise.all([alternativesFor(tool), loadArchitectCatalog(), ClinicianToolService.loadClinicianTools()]);
  const landscape = buildLandscape(metadataMap, displayMap, allTools.map((t) => ({ slug: t.slug, name: t.name, category: t.primary_category })));
  const label = categoryLabel(tool.primary_category);

  return (
    <div className="min-h-screen bg-canvas">
      <header className={`${CONTAINER} pb-8 pt-8 sm:pb-10 sm:pt-12`}>
        <Link href={profileHref(tool)} className="inline-flex min-h-[40px] items-center gap-1.5 text-[14.5px] font-medium text-evergreen-700 hover:underline">
          <ArrowLeft aria-hidden className="h-4 w-4" /> {tool.name}
        </Link>
        <p className="mt-5 text-[14.5px] font-medium text-label-secondary">{label}</p>
        <h1 className="hp-title mt-2 max-w-[22ch]">Alternatives to {tool.name}</h1>
        <p className="hp-lede mt-4 max-w-[46rem]">
          {alternatives.length > 0
            ? `Products that do the same job as ${tool.name}, in order of how closely each fits what ${tool.name} is used for, then how complete its record is. No vendor pays to appear or to move up.`
            : `HeyPsych doesn’t list a product that does the same job as ${tool.name} yet.`}
        </p>
        <p className="mt-4 text-[15px] text-label-secondary">
          {tool.name}: {priceLine(landscape, tool.slug).replace(/^From/, "from")}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/architect?plan=choose-tool" className={BUTTON.primary}>
            Compare them for your practice <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
          <Link href={`/tools/compare?tools=${slug}`} className={BUTTON.secondary}>
            Side by side
          </Link>
        </div>
      </header>

      <div className={`${CONTAINER} pb-20`}>
        {alternatives.length > 0 && (
          <section aria-labelledby="alternatives-title">
            <h2 id="alternatives-title" className="sr-only">
              Alternatives to {tool.name}
            </h2>
            <ul className="divide-y divide-separator border-y border-separator">
              {alternatives.map((alt) => (
                <li key={alt.slug} className="grid gap-x-8 gap-y-2 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <h3 className="text-[18px] font-semibold text-label-primary">
                      <Link href={profileHref(alt)} className="underline decoration-separator-opaque underline-offset-4 hover:decoration-evergreen-700">
                        {alt.name}
                      </Link>
                    </h3>
                    {(alt.one_liner || alt.short_description) && <p className="mt-1 max-w-[46rem] text-[15.5px] leading-snug text-label-secondary">{alt.one_liner || alt.short_description}</p>}
                    <p className="mt-1.5 text-[14.5px] text-label-primary">{priceLine(landscape, alt.slug)}</p>
                  </div>
                  <Link href={`/tools/compare?tools=${slug},${alt.slug}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-[14.5px] font-medium text-evergreen-700 hover:text-evergreen-900">
                    Compare with {tool.name} <ArrowRight aria-hidden className="h-4 w-4" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="switch-title" className="mt-14 max-w-[54rem]">
          <h2 id="switch-title" className="hp-heading">
            Before you switch
          </h2>
          <ul className="mt-4 grid gap-3 text-[16px] leading-relaxed text-label-secondary">
            <li>
              <span className="font-semibold text-label-primary">Export first.</span> Export your records, notes and documents before you cancel; access can end when the subscription does.
            </li>
            <li>
              <span className="font-semibold text-label-primary">Read the contract.</span> Check the notice period and cancellation terms.
            </li>
            <li>
              <span className="font-semibold text-label-primary">Tell clients and staff.</span> A new portal, new reminders and new forms all reach clients; give your team time to learn the new system.
            </li>
          </ul>
        </section>

        <nav aria-label="Related" className="mt-14 flex flex-wrap gap-x-8 gap-y-2 border-t border-separator pt-6">
          <Link href={profileHref(tool)} className={BUTTON.quiet}>
            {tool.name} in full <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
          <Link href={`/tools/for-clinicians/${jobOf(tool)}`} className={BUTTON.quiet}>
            All {label.toLowerCase()} <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
          <Link href="/practice" className={BUTTON.quiet}>
            The work of a practice <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </nav>
      </div>
    </div>
  );
}

// Weekly. Everything this page renders comes from data/ files in the repo, so
// it only changes with a deploy, and a deploy starts a fresh ISR cache anyway.
export const revalidate = 604800;
