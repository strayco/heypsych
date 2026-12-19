/**
 * Find care: the destination hub (docs/active/PRODUCT.md §2).
 *
 * Urgent help first, present without JavaScript and before any choice, and
 * beside it (under it on a phone) the routes people come for in their words:
 * a therapist, a psychiatrist, help for a child or teen, something affordable
 * or free. Then search and the guided start for anyone not sure yet:
 * guidance is optional, never a gate. Then "Who does what", an explanation to
 * work with (choose a kind of help, or compare two) from
 * src/domains/patient-support/kinds-of-help.ts, and the next stage: support
 * between appointments, support lines and groups, and a guide to read first.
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
import { KindsOfHelp } from "@/components/care/KindsOfHelp";
import { JourneyNext } from "@/components/care/JourneyNext";
import { CONTAINER } from "@/components/care/tones";
import { NextStepJourney } from "@/components/path/NextStepJourney";
import { SYMPTOM_CATEGORIES, SYMPTOM_REGISTRY } from "@/domains/symptoms/registry";
import type { SymptomRef } from "@/domains/path";
import { SupportJourney } from "./_components/SupportJourney";
import { CareRoutes, OtherWays } from "./_components/CareRoutes";
import { BETWEEN_ROUTE, CARE_ROUTES, GUIDED_ROUTE } from "./_lib/routes";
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
        {/* Urgent help comes before the routes in the page, so it is read first; from a laptop up it sits beside them. */}
        <div className="grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)]">
          <header className="lg:col-start-1 lg:row-start-1">
            <h1 className="hp-display hp-rise">Find care</h1>
            <p className="hp-lede hp-rise mt-4 max-w-[36rem] [animation-delay:60ms] sm:mt-5">
              Therapists, psychiatrists, online care, apps and support lines: what each one is, who provides it, and where to start.
            </p>
          </header>

          <div className="mt-7 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-1">
            <UrgentHelp
              lines={lines}
              layout="card"
              art={
                <div className="relative aspect-[16/8] bg-terracotta-50">
                  <Illustration id="find-care" priority className="h-full w-full object-cover object-[62%_42%]" sizes="(min-width: 1024px) 520px, 0px" />
                </div>
              }
            />
          </div>

          <nav aria-labelledby="routes-title" className="mt-10 sm:mt-12 lg:col-start-1 lg:row-start-2 lg:mt-10">
            <h2 id="routes-title" data-heading="sans" className="text-[15px] font-semibold text-label-secondary">
              Where to start
            </h2>
            <div className="mt-2.5">
              <CareRoutes routes={CARE_ROUTES} />
            </div>
          </nav>
        </div>

        <div className="mt-10 sm:mt-14">
          <OtherWays guided={featureFlags.pathWorkspace ? GUIDED_ROUTE : { ...GUIDED_ROUTE, line: "Three kinds of help to choose from, with what each one is." }} />
        </div>

        <section id="who-does-what" aria-labelledby="who-title" className="mt-16 scroll-mt-24 sm:mt-24">
          <div className="max-w-[46rem]">
            <h2 id="who-title" className="hp-title">
              Who does what
            </h2>
            <p className="hp-lede mt-4">An app, a coach, a therapist and a psychiatrist do different things. Choose one to see what it involves, or compare two.</p>
          </div>
          <div className="mt-8 sm:mt-10">
            <KindsOfHelp lines={lines} />
          </div>
        </section>

        <div className="mt-16 sm:mt-24">
          <JourneyNext
            title="Between appointments"
            steps={[
              { stage: "resources", title: BETWEEN_ROUTE.title, line: BETWEEN_ROUTE.line, href: BETWEEN_ROUTE.href },
              { stage: "resources", title: "Support lines and groups", line: "Organizations, peer groups and lines for particular communities.", href: "/resources/support-community/organizations-communities" },
              { stage: "learning", title: "Your first therapy session", line: "What usually happens, and what to ask.", href: "/learn/how-to-find-therapist#your-first-appointment" },
            ]}
          />
        </div>

        <p className="mt-14 max-w-3xl border-t border-separator pt-6 text-[13px] leading-relaxed text-label-tertiary">
          Educational information, not a diagnosis. HeyPsych does not provide medical advice or treatment.
        </p>
      </div>
    </div>
  );
}
