/**
 * Find care: the destination hub (docs/active/PRODUCT.md §2).
 *
 * Urgent help first, present without JavaScript and before any choice. Then
 * the starting points as direct routes in the visitor's words (therapist,
 * psychiatrist, a child or teen, affordable care, support between
 * appointments, search), with the guided start offered last for anyone not
 * sure yet: guidance is optional, never a gate. Then "Who does what": the
 * kinds of help side by side, from src/domains/patient-support/kinds-of-help.ts.
 *
 * `?need=support` is the guided start itself (NextStepJourney, the
 * clinician-reviewed evaluator; answers stay in the browser). With
 * NEXT_PUBLIC_PATH_WORKSPACE=false it falls back to the previous care-type
 * links (SupportJourney). See docs/active/contracts/PATIENT_PILOT_CONTRACT.md.
 *
 * Feature flag PATIENT_SUPPORT_JOURNEY: when disabled, redirects to
 * /tools/find-support.
 */

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { featureFlags } from "@/lib/config/feature-flags";
import { Illustration } from "@/components/illustrations/Illustration";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { UrgentHelp } from "@/components/care/UrgentHelp";
import { loadUrgentLines } from "@/components/care/urgent";
import { WhoDoesWhat } from "@/components/care/WhoDoesWhat";
import { CONTAINER } from "@/components/care/tones";
import { NextStepJourney } from "@/components/path/NextStepJourney";
import { SYMPTOM_CATEGORIES, SYMPTOM_REGISTRY } from "@/domains/symptoms/registry";
import type { SymptomRef } from "@/domains/path";
import { SupportJourney } from "./_components/SupportJourney";
import { CareRoutes } from "./_components/CareRoutes";
import { CARE_ROUTES, GUIDED_ROUTE } from "./_lib/routes";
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
  if (!featureFlags.patientSupportJourney) {
    redirect("/tools/find-support");
  }

  const { need } = await searchParams;
  const lines = await loadUrgentLines();

  if (need === "support") {
    return (
      <div className="min-h-screen bg-canvas">
        <div className={`${CONTAINER} pb-20 pt-6 sm:pt-8`}>
          <Breadcrumbs trail={[{ label: "Find care", href: "/find-support" }]} current="Guided start" />
          <div className="mt-5">
            <UrgentHelp lines={lines} />
          </div>
          <h1 className="sr-only">Find your next step</h1>
          <div className="mt-8">{featureFlags.pathWorkspace ? <NextStepJourney categories={SYMPTOM_CATEGORIES} refs={symptomRefs()} /> : <SupportJourney />}</div>
          <p className="mt-14 max-w-3xl border-t border-separator pt-6 text-[13px] leading-relaxed text-label-tertiary">
            Educational information, not a diagnosis. HeyPsych does not provide medical advice or treatment.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className={`${CONTAINER} pb-20 pt-8 sm:pt-12`}>
        <header className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.66fr)] lg:gap-14">
          <div>
            <h1 className="hp-display hp-rise">Find care</h1>
            <p className="hp-lede hp-rise mt-5 max-w-[36rem] [animation-delay:60ms]">
              Therapists, psychiatrists, online care, apps and support lines: what each one is, who provides it, and where to start.
            </p>
          </div>
          <div className="relative hidden aspect-[16/10] overflow-hidden rounded-[30px] bg-terracotta-50 lg:block">
            <Illustration id="find-care" priority className="h-full w-full object-cover object-[62%_50%]" sizes="(min-width: 1024px) 480px, 0px" />
          </div>
        </header>

        <div className="mt-8 sm:mt-10">
          <UrgentHelp lines={lines} />
        </div>

        <nav aria-labelledby="routes-title" className="mt-16 sm:mt-20">
          <h2 id="routes-title" className="hp-title">
            Where to start
          </h2>
          <div className="mt-6 sm:mt-8">
            <CareRoutes routes={CARE_ROUTES} guided={featureFlags.pathWorkspace ? GUIDED_ROUTE : { ...GUIDED_ROUTE, line: "Three kinds of help to choose from, with what each one is." }} />
          </div>
        </nav>

        <section id="who-does-what" aria-labelledby="who-title" className="mt-20 scroll-mt-28 sm:mt-24">
          <div className="max-w-[44rem]">
            <h2 id="who-title" className="hp-title">
              Who does what
            </h2>
            <p className="hp-lede mt-4">An app, a coach, a therapist and a psychiatrist do different things. Here is what each kind of help is, who provides it, and how people usually pay.</p>
          </div>
          <div className="mt-8">
            <WhoDoesWhat />
          </div>
        </section>

        <p className="mt-16 max-w-3xl border-t border-separator pt-6 text-[13px] leading-relaxed text-label-tertiary">
          Educational information, not a diagnosis. HeyPsych does not provide medical advice or treatment.
        </p>
      </div>
    </div>
  );
}
