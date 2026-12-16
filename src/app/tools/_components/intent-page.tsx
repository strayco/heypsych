/**
 * Intent pages: /tools/online-therapy, /online-psychiatry, /self-guided,
 * /free-apps, /takes-insurance, /peer-support. What someone is looking for,
 * with honest numbers for the set, what to check before choosing, three good
 * places to start, and every option as a compact list you narrow in place. Each route file is a wrapper.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { siteConfig } from "@/lib/config/site";
import { INTENTS, getIntent, glance, matchesIntent, shelfOrder, type IntentId } from "@/domains/patient-tools/shelves/model";
import { loadPatientFinder } from "@/lib/tools/patient-finder-data";
import { PageIntro } from "@/components/brand/PageIntro";
import { GlanceStrip, IntentTiles } from "@/components/patient-tools/shelves/Shelves";
import { OptionList } from "@/components/patient-tools/shelves/OptionList";
import { FitPicker } from "@/components/patient-tools/fit/FitPicker";
import type { StepId } from "@/domains/patient-tools/ladder/model";
import { AppSearch } from "@/components/patient-tools/shelves/AppSearch";
import { SavedTray } from "@/components/patient-tools/shelves/SavedTray";
import { AllAppsIndex, CrisisLine, HowThisWorks } from "@/components/patient-tools/finder/PatientHub";
import { formatReviewDate } from "@/domains/tools/clinician-hub/model";
import { CONTAINER } from "@/components/care/tones";

export async function intentMetadata(id: IntentId): Promise<Metadata> {
  const intent = getIntent(id);
  if (!intent) return {};
  const { apps } = await loadPatientFinder(null);
  const count = apps.filter((a) => matchesIntent(a, intent)).length;
  const url = `${siteConfig.url}${intent.href}`;
  const description = `${intent.description} ${count} options.`;
  return {
    title: intent.title,
    description,
    alternates: { canonical: url },
    openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title: intent.title, description, url, type: "website" },
  };
}

/** Which ladder step an intent is, for its approaches; null when it spans steps. */
const STEP_OF: Record<IntentId, StepId | null> = {
  "online-therapy": "therapist",
  "online-psychiatry": "prescriber",
  "self-guided": "self-guided",
  "peer-support": "peer",
  "free-apps": null,
  "takes-insurance": null,
};

export async function IntentPage({ id }: { id: IntentId }) {
  const intent = getIntent(id);
  if (!intent) notFound();
  const data = await loadPatientFinder(null);
  const inScope = data.apps.filter((a) => matchesIntent(a, intent)).sort(shelfOrder);
  const g = glance(inScope, (slug) => data.prices[slug] ?? null);
  const reviewed = formatReviewDate(data.lastReviewed);

  const otherCounts = Object.fromEntries(INTENTS.map((i) => [i.id, data.apps.filter((a) => matchesIntent(a, i)).length]));

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: intent.title,
    url: `${siteConfig.url}${intent.href}`,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "Apps and online care", item: `${siteConfig.url}/tools` },
        { "@type": "ListItem", position: 3, name: intent.label, item: `${siteConfig.url}${intent.href}` },
      ],
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: inScope.length,
      itemListElement: inScope.slice(0, 30).map((a, i) => ({ "@type": "ListItem", position: i + 1, name: a.name, url: `${siteConfig.url}${a.href}` })),
    },
  };

  return (
    <div className="bg-canvas min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <PageIntro
        title={intent.title}
        object="tools"
        parent={{ label: "Apps and online care", href: "/tools" }}
        description={intent.description}
        footnote={`${inScope.length} options.${reviewed ? ` Most recent review ${reviewed}.` : ""} Information, not medical advice.`}
      >
        <AppSearch apps={inScope} placeholder={`Search ${inScope.length} options by name or word`} />
      </PageIntro>

      <div className={`${CONTAINER} pb-24`}>
        <CrisisLine crisis={data.crisis} />

        <div className="mt-8 grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-stretch">
          <section aria-label="At a glance" className="min-w-0">
            <GlanceStrip glance={g} />
          </section>
          <aside aria-labelledby="checklist-title" className="rounded-[22px] bg-ivory p-5 sm:p-6">
            <h2 id="checklist-title" data-heading="sans" className="text-[16px] font-semibold text-label-primary">
              Before you choose
            </h2>
            <ul className="mt-3 space-y-2">
              {intent.checklist.map((item) => (
                <li key={item} className="flex gap-2.5 text-[14.5px] leading-snug text-label-secondary">
                  <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-500" />
                  {item}
                </li>
              ))}
            </ul>
          </aside>
        </div>

        <section aria-label="Which one is right for you" className="mt-12 rounded-[30px] bg-white px-5 py-8 ring-1 ring-separator sm:px-8 sm:py-10">
          <FitPicker apps={inScope} step={STEP_OF[intent.id]} noun="options" />
        </section>

        <section aria-labelledby="all-title" className="mt-16 sm:mt-20">
          <h2 id="all-title" className="hp-heading text-[28px] sm:text-[34px]">
            Every option, narrowed your way
          </h2>
          <div className="mt-5">
            <OptionList apps={inScope} hidePay={intent.pay} />
          </div>
        </section>

        <section aria-labelledby="else-title" className="mt-20 sm:mt-24">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,2fr)] lg:gap-12">
            <div className="min-w-0">
              <h2 id="else-title" className="hp-heading text-[28px] sm:text-[34px]">
                Looking for something else?
              </h2>
              <Link href="/tools" className="mt-4 inline-flex min-h-[40px] items-center text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                Browse everything
              </Link>
            </div>
            <div className="min-w-0">
              <IntentTiles intents={INTENTS} counts={otherCounts} current={intent.id} />
            </div>
          </div>
        </section>

        <AllAppsIndex apps={inScope} label="Every option here" />
        <HowThisWorks />
      </div>
      <SavedTray />
    </div>
  );
}
