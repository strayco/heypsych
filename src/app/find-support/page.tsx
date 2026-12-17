/**
 * Find Support — the patient and family entry
 *
 * Reached from "Find my way" on the homepage.
 *
 * Step one asks "What brings you here?" and offers plain-language starting
 * points that lead to existing HeyPsych experiences (see SupportEntry). The
 * "treatment or support" starting point continues here, at ?need=support, to
 * the next-step journey (NextStepJourney): the clinician-reviewed
 * patient-support evaluator, pre-filled from the visitor's own notes. With
 * NEXT_PUBLIC_PATH_WORKSPACE=false it falls back to the previous care-type
 * links (SupportJourney).
 *
 * Crisis information is shown on every view, independently of any choice,
 * and without JavaScript. Journey answers stay in the visitor's browser.
 *
 * See: docs/active/contracts/PATIENT_PILOT_CONTRACT.md
 *
 * Feature flag: PATIENT_SUPPORT_JOURNEY
 * When disabled, redirects to /tools/find-support (existing hub).
 */

import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Phone } from "lucide-react";
import { featureFlags } from "@/lib/config/feature-flags";
import { Illustration } from "@/components/illustrations/Illustration";
import { displayFont } from "@/components/brand/fonts";
import { SupportJourney } from "./_components/SupportJourney";
import { SupportEntry } from "./_components/SupportEntry";
import { Pathway } from "@/components/visual/Pathway";
import type { PathwayStep } from "@/domains/visual/schema";

/** The guided start (NextStepJourney), step by step, as it actually runs. */
const GUIDED_START: PathwayStep[] = [
  { id: "safety", title: "One safety question first", detail: "If you might be in danger, help comes first: call or text 988." },
  { id: "answers", title: "Answer what you can", detail: "Five short questions, in any order. Skip any you like." },
  { id: "step", title: "Your next step takes shape", detail: "It updates with each answer and says why it fits." },
  { id: "keep", title: "Keep it and take it with you", detail: "A one-page summary to print and bring to a clinician." },
];
import { NextStepJourney } from "@/components/path/NextStepJourney";
import { SYMPTOM_CATEGORIES, SYMPTOM_REGISTRY } from "@/domains/symptoms/registry";
import type { SymptomRef } from "@/domains/path";
import { findSupportMetadata } from "./_lib/seo";

export async function generateMetadata({ searchParams }: FindSupportPageProps): Promise<Metadata> {
  return findSupportMetadata(await searchParams);
}

/** Public symptom reference data, so the journey can pre-fill from the visitor's own notes. */
function symptomRefs(): SymptomRef[] {
  return SYMPTOM_REGISTRY.map((s) => ({ slug: s.slug, name: s.name, category: s.category, alsoCausedBy: [], seekHelpWhen: [] }));
}

interface FindSupportPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function FindSupportPage({ searchParams }: FindSupportPageProps) {
  // Feature flag check - redirect to existing hub if disabled
  if (!featureFlags.patientSupportJourney) {
    redirect("/tools/find-support");
  }

  const { need } = await searchParams;
  const showSupportTypes = need === "support";

  const crisisLink =
    "font-semibold text-terracotta-800 underline decoration-terracotta-300 underline-offset-4 hover:decoration-terracotta-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  const quietLink =
    "font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

  return (
    <div className={`${displayFont.variable} min-h-screen bg-canvas`}>
      <div className="mx-auto max-w-[1320px] px-5 pb-20 pt-6 sm:px-8 sm:pt-10">
        {/* Crisis information: always present, before any choice. */}
        <aside aria-label="Crisis support" className="flex gap-3.5 rounded-[22px] bg-terracotta-50 px-4 py-4 ring-1 ring-terracotta-100 sm:items-center sm:px-6">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta-500 text-white">
            <Phone className="h-4 w-4" />
          </span>
          <p className="text-[14.5px] leading-relaxed text-label-primary sm:text-[15px]">
            <span className="font-semibold">If you&apos;re in crisis or thinking about harming yourself,</span> call or text{" "}
            <a href="tel:988" className={crisisLink}>
              988
            </a>{" "}
            (Suicide &amp; Crisis Lifeline, US) or text HOME to{" "}
            <a href="sms:741741" className={crisisLink}>
              741741
            </a>
            . Both are free and available 24/7. If you&apos;re in immediate danger, call 911.{" "}
            <Link href="/resources/support-community/immediate-crisis" className={crisisLink}>
              More crisis resources
            </Link>
          </p>
        </aside>

        {showSupportTypes ? (
          <div className="mt-8">
            <Link
              href="/find-support"
              className="mb-6 inline-flex min-h-[36px] items-center gap-1.5 text-[14px] font-medium text-evergreen-700 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeft aria-hidden className="h-4 w-4" /> What brings you here?
            </Link>
            <h1 className="sr-only">Find your next step</h1>
            {featureFlags.pathWorkspace ? <NextStepJourney categories={SYMPTOM_CATEGORIES} refs={symptomRefs()} /> : <SupportJourney />}
          </div>
        ) : (
          <>
            <header className="grid items-center gap-8 pb-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)] lg:gap-14 lg:pb-12">
              <div>
                <h1 className="hp-title hp-rise text-[42px] sm:text-[56px] lg:text-[68px]">What brings you here?</h1>
                <p className="hp-lede hp-rise mt-4 max-w-[34rem] [animation-delay:60ms]">
                  Pick whatever fits best. You can change direction at any point, and none of this is a diagnosis.
                </p>
              </div>
              <div className="relative hidden aspect-[16/10] overflow-hidden rounded-[30px] bg-terracotta-50 lg:block">
                <Illustration id="find-care" priority className="h-full w-full object-cover object-[60%_50%]" sizes="(min-width: 1024px) 480px, 0px" />
              </div>
            </header>

            <SupportEntry />

            {/* The guided start as a journey: what happens, in order, before anyone commits to anything. */}
            {featureFlags.pathWorkspace && (
              <section aria-labelledby="guided-start-title" className="mt-10 rounded-[28px] bg-white p-6 ring-1 ring-separator sm:p-8">
                <h2 id="guided-start-title" className="hp-heading text-[24px] sm:text-[28px]">
                  How the guided start works
                </h2>
                <p className="mt-1.5 max-w-[44rem] text-[15px] leading-relaxed text-label-secondary">About a minute, in plain language. Nothing you choose leaves this device.</p>
                <div className="mt-7">
                  <Pathway steps={GUIDED_START} label="How the guided start works" tone="terracotta" />
                </div>
                <Link href="/find-support?need=support" className="mt-7 inline-flex items-center gap-2 rounded-full bg-evergreen-800 px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-evergreen-900">
                  Start here
                </Link>
              </section>
            )}

            <p className="mt-8 text-[15px] text-label-secondary">
              Prefer to look around?{" "}
              <Link href="/conditions" className={quietLink}>
                Browse everything
              </Link>{" "}
              or{" "}
              <Link href="/search" className={quietLink}>
                search
              </Link>
              .
            </p>
          </>
        )}

        <p className="mt-14 max-w-3xl border-t border-separator pt-6 text-[12.5px] leading-relaxed text-label-tertiary">
          HeyPsych offers information and decision support. It is not a substitute for professional medical advice, diagnosis, or treatment.
        </p>
      </div>
    </div>
  );
}
