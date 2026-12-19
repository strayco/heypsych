/**
 * Symptoms hub: start from what you are noticing.
 *
 * A search that understands everyday words (it shows the crisis line first
 * when a search suggests danger), then every symptom on one screen, gathered
 * by the kind of experience it is, each with its whole one-line description.
 * Typography, not cards: a kind is a heading and a list. Server-rendered for
 * SEO, with the search as the only client-side part.
 */

import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Phone, Search } from "lucide-react";
import { generateSymptomsHubMetadata } from "@/lib/seo/metadata-generators/symptom";
import { buildSymptomsHubSchema } from "@/lib/seo/schema-builders/symptom";
import { getIndexableSymptoms, SYMPTOM_CATEGORIES, getSuggestedPrompts, getPrebuiltSearchIndex } from "@/domains/symptoms";
import { SymptomsSearchClient } from "./search-client";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { SubjectArt } from "@/components/directory/SubjectArt";
import { TONE_STYLE } from "@/components/directory/tone";
import { countOf, symptomAreaTone } from "@/components/directory/topics";
import { NoticedSummary } from "@/components/hubs/NoticedSummary";
import { ILLUSTRATIONS } from "@/lib/illustrations/registry";

export const metadata = generateSymptomsHubMetadata();

export default async function SymptomsPage() {
  const symptoms = [...getIndexableSymptoms()].sort((a, b) => a.name.localeCompare(b.name));
  const suggestedPrompts = getSuggestedPrompts();
  const searchIndex = getPrebuiltSearchIndex();
  const schemas = buildSymptomsHubSchema();

  // Every symptom appears once, under its kind of experience; any without a
  // known kind still gets a place, so no page drops out of the hub.
  const known = new Set(SYMPTOM_CATEGORIES.map((c) => c.id));
  const areas = [
    ...SYMPTOM_CATEGORIES.map((c) => ({ id: c.id, name: c.name, description: c.description, members: symptoms.filter((s) => s.category === c.id) })),
    { id: "other", name: "Other experiences", description: "Symptoms that don't fit the kinds above.", members: symptoms.filter((s) => !known.has(s.category)) },
  ].filter((a) => a.members.length > 0);

  return (
    <>
      {schemas.map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}

      <div className="bg-canvas">
        {/* Raised above what follows so the search results open over the page. */}
        <section className="relative z-20 mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8 lg:pb-14">
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-start lg:gap-16">
            <div className="min-w-0">
              <Breadcrumbs trail={[{ label: "Understand", href: "/conditions" }]} current="Symptoms" />
              <h1 className="hp-title mt-4 sm:mt-6">Symptoms</h1>
              <p className="hp-lede mt-4 max-w-[42rem]">Describe what you’ve been noticing, in your own words. Each symptom page goes from what it can feel like, to what it can relate to, to what to do next.</p>
              <div className="mt-7 max-w-[46rem]">
                <Suspense
                  fallback={
                    <div className="flex h-14 items-center rounded-full border border-separator-opaque bg-surface px-5 shadow-control">
                      <Search aria-hidden className="mr-3 h-5 w-5 text-label-tertiary" />
                      <span className="text-label-tertiary">What have you been noticing?</span>
                    </div>
                  }
                >
                  <SymptomsSearchClient searchIndex={searchIndex} suggestedPrompts={suggestedPrompts} />
                </Suspense>
              </div>
            </div>
            <SubjectArt id="understand" ground={ILLUSTRATIONS.understand.ground} priority className="mt-2 hidden aspect-[4/3] rounded-[28px] lg:block" sizes="420px" />
          </div>
        </section>

        <NoticedSummary />

        {/* Every symptom, by the kind of experience it is ------------------------- */}
        <section aria-labelledby="kinds-title" className="mx-auto max-w-[1320px] px-5 pt-4 sm:px-8 sm:pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-separator pb-4">
            <h2 id="kinds-title" className="hp-heading">
              Kinds of experience
            </h2>
            <p className="text-[14px] text-label-tertiary">{countOf(symptoms.length, "symptoms")}</p>
          </div>
          <div className="mt-8 gap-x-14 sm:columns-2 lg:columns-3">
            {areas.map((area) => {
              const t = TONE_STYLE[symptomAreaTone(area.id)];
              return (
                <section key={area.id} id={area.id} aria-labelledby={`${area.id}-title`} className="mb-10 break-inside-avoid scroll-mt-28">
                  <h3 id={`${area.id}-title`} className="hp-subheading flex items-center gap-2.5">
                    <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${t.dot}`} />
                    {area.name}
                  </h3>
                  <p className="mt-1 text-[14.5px] leading-snug text-label-tertiary">{area.description}</p>
                  <ul className="mt-3">
                    {area.members.map((s) => (
                      <li key={s.slug} className="border-t border-separator first:border-t-0">
                        <Link href={`/symptoms/${s.slug}`} className="group block py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="text-[16.5px] font-semibold leading-snug text-label-primary group-hover:text-evergreen-800">{s.name}</span>
                            <ArrowRight aria-hidden className="h-4 w-4 shrink-0 translate-y-0.5 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 motion-reduce:transition-none" />
                          </span>
                          {s.shortDefinition && <span className="mt-1 hidden text-[15px] leading-relaxed text-label-secondary sm:block">{s.shortDefinition}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </section>

        {/* Where to go next ------------------------------------------------------- */}
        <section aria-labelledby="next-title" className="mx-auto max-w-[1320px] px-5 pb-20 pt-6 sm:px-8 sm:pt-10">
          <h2 id="next-title" className="sr-only">
            Where to go next
          </h2>
          <ul className="grid border-t border-separator md:grid-cols-3 md:gap-x-10">
            <li className="border-b border-separator md:border-b-0">
              <Link href="/conditions" className="group flex items-start justify-between gap-4 py-5">
                <span>
                  <span className="hp-subheading block group-hover:text-evergreen-800">Conditions</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-label-secondary">What each condition is, how it is assessed and treated.</span>
                </span>
                <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" />
              </Link>
            </li>
            <li className="border-b border-separator md:border-b-0">
              <Link href="/resources/assessments-screeners" className="group flex items-start justify-between gap-4 py-5">
                <span>
                  <span className="hp-subheading block group-hover:text-evergreen-800">Assessments and screeners</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-label-secondary">Validated questionnaires to bring to an appointment.</span>
                </span>
                <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" />
              </Link>
            </li>
            <li className="border-b border-separator md:border-b-0">
              <Link href="/find-support" className="group flex items-start justify-between gap-4 py-5">
                <span>
                  <span className="hp-subheading block group-hover:text-evergreen-800">Find care</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-label-secondary">Psychiatrists, therapists, online care and support lines.</span>
                </span>
                <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" />
              </Link>
            </li>
          </ul>

          <div className="mt-10 flex flex-col gap-4 rounded-[24px] bg-terracotta-50 p-5 ring-1 ring-terracotta-100 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p className="flex items-start gap-3 text-[15.5px] leading-snug text-label-primary">
              <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta-500 text-white">
                <Phone className="h-4 w-4" />
              </span>
              <span className="pt-1.5">If you might act on thoughts of harming yourself, help is there now: free and confidential, any time, in the US.</span>
            </p>
            <div className="flex shrink-0 flex-wrap gap-2.5 sm:ml-6">
              <a href="tel:988" className="inline-flex min-h-11 items-center rounded-full bg-terracotta-600 px-5 text-[15px] font-semibold text-white hover:bg-terracotta-700">
                Call 988
              </a>
              <a href="sms:988" className="inline-flex min-h-11 items-center rounded-full bg-surface px-5 text-[15px] font-semibold text-label-primary ring-1 ring-terracotta-200 hover:ring-terracotta-300">
                Text 988
              </a>
              <Link href="/resources/support-community/immediate-crisis" className="inline-flex min-h-11 items-center px-2 text-[15px] font-medium text-terracotta-800 underline decoration-terracotta-200 underline-offset-4 hover:decoration-terracotta-700">
                More crisis lines
              </Link>
            </div>
          </div>
          <p className="mt-8 text-[14px] text-label-tertiary">Educational information, not a diagnosis.</p>
        </section>
      </div>
    </>
  );
}
