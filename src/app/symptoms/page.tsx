/**
 * Symptoms Hub Page
 *
 * Start from what you are noticing: a search that understands everyday
 * words (with the crisis line if a search suggests danger), then every
 * symptom on one screen, gathered by the kind of experience it is, each in
 * the tone of the conditions it sits closest to. Server-rendered for SEO,
 * with the search as the only client-side part.
 */

import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Phone, Search, UserRound } from "lucide-react";
import { generateSymptomsHubMetadata } from "@/lib/seo/metadata-generators/symptom";
import { buildSymptomsHubSchema } from "@/lib/seo/schema-builders/symptom";
import { getIndexableSymptoms, SYMPTOM_CATEGORIES, getSuggestedPrompts, getPrebuiltSearchIndex } from "@/domains/symptoms";
import { SymptomsSearchClient } from "./search-client";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TONE_STYLE } from "@/components/directory/tone";
import { countOf, symptomAreaTone } from "@/components/directory/topics";
import { NoticedSummary } from "@/components/hubs/NoticedSummary";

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
        <DirectoryIntro
          title="Symptoms"
          tone="mist"
          seed="symptoms"
          trail={[{ label: "Understand", href: "/conditions" }]}
          description="Describe what you've been noticing, in your own words. See what it can feel like, and what it can relate to."
          footnote="This helps you put words to an experience. It can't diagnose a condition or replace a professional evaluation."
        >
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
        </DirectoryIntro>

        <NoticedSummary />

        {/* Every symptom, by the kind of experience it is ------------------------- */}
        <section aria-labelledby="kinds-title" className="mx-auto max-w-[1320px] px-5 pt-6 sm:px-8 sm:pt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 id="kinds-title" className="hp-heading text-[28px] sm:text-[34px]">
              Kinds of experience
            </h2>
            <p className="text-[14px] text-label-tertiary">{countOf(symptoms.length, "symptoms")}, each with its own page</p>
          </div>
          <div className="mt-6 gap-3 sm:columns-2 lg:columns-3">
            {areas.map((area) => {
              const t = TONE_STYLE[symptomAreaTone(area.id)];
              return (
                <section key={area.id} id={area.id} aria-labelledby={`${area.id}-title`} className={`mb-3 break-inside-avoid scroll-mt-28 rounded-[24px] p-5 ring-1 ring-black/[0.04] sm:p-6 ${t.ground}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 id={`${area.id}-title`} className="hp-heading text-[22px] sm:text-[24px]">
                      {area.name}
                    </h3>
                    <span className={`text-[13px] font-medium tabular-nums ${t.ink}`}>{area.members.length}</span>
                  </div>
                  <p className="mt-1 text-[14px] leading-snug text-label-secondary">{area.description}</p>
                  <ul className="mt-4 space-y-1.5">
                    {area.members.map((s) => (
                      <li key={s.slug}>
                        <Link
                          href={`/symptoms/${s.slug}`}
                          className="group flex min-h-11 items-start gap-3 rounded-[16px] bg-surface/80 px-4 py-3 ring-1 ring-black/[0.03] transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15.5px] font-semibold leading-snug text-label-primary group-hover:text-evergreen-800">{s.name}</span>
                            {s.shortDefinition && <span className="mt-0.5 hidden text-[13.5px] leading-snug text-label-secondary sm:line-clamp-2">{s.shortDefinition}</span>}
                          </span>
                          <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </section>

        {/* What this can and can't do ------------------------------------------ */}
        <section aria-labelledby="about-explorer" className="mx-auto max-w-[1320px] px-5 pt-14 sm:px-8 sm:pt-20">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] lg:gap-14">
            <h2 id="about-explorer" className="hp-heading text-[26px] sm:text-[30px]">
              What this can and can&apos;t do
            </h2>
            <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
              <div>
                <p className="text-[15px] font-semibold text-botanical-800">It can help you</p>
                <ul className="mt-3 space-y-2.5 text-[15px] leading-snug text-label-secondary">
                  {[
                    "Understand what different symptoms can feel like",
                    "Learn about conditions where symptoms may appear",
                    "Find words to describe your experience",
                    "Know when it might be helpful to seek professional support",
                  ].map((t) => (
                    <li key={t} className="flex gap-3">
                      <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-botanical-500" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[15px] font-semibold text-terracotta-700">It can&apos;t</p>
                <ul className="mt-3 space-y-2.5 text-[15px] leading-snug text-label-secondary">
                  {["Diagnose any mental health condition", "Tell you which condition you likely have", "Provide treatment recommendations", "Replace evaluation by a qualified professional"].map((t) => (
                    <li key={t} className="flex gap-3">
                      <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta-400" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Next steps ------------------------------------------------------------ */}
        <section aria-labelledby="next-steps" className="mx-auto max-w-[1320px] px-5 pb-20 pt-14 sm:px-8 sm:pt-20">
          <h2 id="next-steps" className="sr-only">
            Next steps
          </h2>
          <div className="grid gap-3 lg:grid-cols-12">
            <div className="rounded-[26px] bg-terracotta-50 p-6 ring-1 ring-terracotta-100 sm:p-7 lg:col-span-6">
              <div className="flex items-start gap-4">
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-terracotta-400 text-white">
                  <Phone className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="hp-heading text-[24px]">If you&apos;re in crisis, help is available now</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">Free and confidential, any time, in the US.</p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <a href="tel:988" className="inline-flex min-h-11 items-center rounded-full bg-terracotta-600 px-5 text-[15px] font-semibold text-white hover:bg-terracotta-700">
                      Call 988
                    </a>
                    <a href="sms:988" className="inline-flex min-h-11 items-center rounded-full bg-surface px-5 text-[15px] font-semibold text-label-primary ring-1 ring-terracotta-200 hover:ring-terracotta-300">
                      Text 988
                    </a>
                    <Link href="/resources/support-community/immediate-crisis" className="inline-flex min-h-11 items-center gap-1.5 px-2 text-[15px] font-medium text-terracotta-800 underline decoration-terracotta-200 underline-offset-4 hover:decoration-terracotta-700">
                      More crisis lines
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            <Link href="/resources/assessments-screeners" className="group flex items-start gap-4 rounded-[26px] bg-surface p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated sm:p-7 lg:col-span-3 lg:flex-col lg:justify-between lg:gap-0">
              <ClipboardCheck aria-hidden className="h-6 w-6 shrink-0 text-evergreen-700" />
              <span className="block lg:mt-6">
                <span className="block text-[17px] font-semibold text-label-primary group-hover:text-evergreen-800">Take an assessment</span>
                <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">Validated screening tools for common conditions</span>
              </span>
            </Link>
            <Link href="/psychiatrists" className="group flex items-start gap-4 rounded-[26px] bg-surface p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated sm:p-7 lg:col-span-3 lg:flex-col lg:justify-between lg:gap-0">
              <UserRound aria-hidden className="h-6 w-6 shrink-0 text-evergreen-700" />
              <span className="block lg:mt-6">
                <span className="block text-[17px] font-semibold text-label-primary group-hover:text-evergreen-800">Find a provider</span>
                <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">Search for psychiatrists and mental health professionals</span>
              </span>
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
