/**
 * /tools: Apps and online care, inside Find care.
 *
 * Leads with what is going on (sleep, anxiety, low mood…). On a laptop, a
 * need opens beside the list into a few options from each kind of help it
 * has; on a phone each need is a link to its page, which shows the same few
 * first. The kind of help and the way of paying are filters, not needs, so
 * they sit apart as links to their own pages. Search for anyone who already
 * knows the name. Urgent help sits above everything, because no app is the
 * answer to a crisis. The whole catalog lives on the need pages, on request.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { Waves } from "@/components/illustrations/Waves";
import { SponsoredCard } from "@/components/commercial/SponsoredCard";
import { UrgentLine } from "@/components/care/UrgentHelp";
import { CONTAINER } from "@/components/care/tones";
import type { UrgentLines } from "@/domains/patient-support/urgent-lines";
import { isNeed, pickOrderNote, picksByGroup, pickOrderFor } from "@/domains/patient-tools/finder/model";
import { CARE_NEEDS } from "@/domains/patient-tools/needs";
import type { PatientFinderData } from "@/lib/tools/patient-finder-data";
import { formatReviewDate } from "@/domains/tools/clinician-hub/model";
import { AppSearch } from "@/components/patient-tools/shelves/AppSearch";
import { SavedTray } from "@/components/patient-tools/shelves/SavedTray";
import { OptionGroups } from "@/components/patient-tools/OptionGroups";
import { NeedExplorer, type NeedEntry } from "./NeedExplorer";

const quietLink =
  "inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function PatientHub({ data, urgent }: { data: PatientFinderData; urgent: UrgentLines }) {
  const reviewed = formatReviewDate(data.lastReviewed);
  // What's going on opens beside the list; the help you have in mind and how you'd pay are filters, not needs,
  // so they sit apart as plain links to their pages.
  const kinds = CARE_NEEDS.filter((n) => !isNeed(n.id) && n.shape === "kind");
  const pay = CARE_NEEDS.filter((n) => !isNeed(n.id) && n.shape !== "kind");
  const entries: NeedEntry[] = CARE_NEEDS.filter((n) => isNeed(n.id)).map((n) => {
    const need = isNeed(n.id) ? n.id : null;
    const apps = data.apps.filter(n.matches).sort(pickOrderFor(need));
    const two = picksByGroup(apps, 4, need);
    const groups = two.length === 1 ? [{ ...two[0], picks: two[0].picks.slice(0, 4) }] : two.map((g) => ({ ...g, picks: g.picks.slice(0, 1) }));
    return {
      id: n.id,
      label: n.label,
      line: n.line,
      href: n.href,
      panel: (
        <div>
          <h3 className="hp-heading">{n.label}</h3>
          <p className="mt-2 max-w-[40rem] text-[16px] leading-relaxed text-label-secondary">{n.line}</p>
          <div className="mt-6">
            <OptionGroups groups={groups} idPrefix={`hub-${n.id}`} headingLevel={4} />
          </div>
          <Link href={n.href} className={`${quietLink} mt-5`}>
            See all {apps.length} options <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </div>
      ),
    };
  });

  return (
    <div className="min-h-screen bg-canvas">
      <section className="relative isolate z-20">
        <Waves tone="mist" seed="Apps and online care" className="absolute right-0 top-0 -z-10 h-[112px] w-full opacity-60 sm:h-[220px] sm:w-[52%] sm:opacity-90 [mask-image:linear-gradient(to_right,transparent,black_45%)]" />
        <div className={`${CONTAINER} pb-8 pt-6 sm:pb-10 sm:pt-8`}>
          <Breadcrumbs trail={[{ label: "Find care", href: "/find-support" }]} current="Apps and online care" />
          <h1 className="hp-title mt-5 sm:mt-6">Apps and online care</h1>
          <p className="hp-lede mt-4 max-w-[44rem]">Self-guided apps, online therapy and psychiatry, and peer support, by what you need. Each shows what it costs, the research behind it and how it handles your data.</p>
          <div className="mt-7 max-w-[44rem]">
            <AppSearch apps={data.apps} placeholder="Try “sleep”, “free” or a name" />
          </div>
        </div>
      </section>

      <div className={`${CONTAINER} pb-24`}>
        <UrgentLine lines={urgent} />

        <section aria-labelledby="needs-title" className="mt-12 sm:mt-14">
          <h2 id="needs-title" className="hp-heading">
            What do you need help with?
          </h2>
          <div className="mt-6">
            <NeedExplorer entries={entries} label="Needs" />
          </div>
          <div className="mt-8 grid max-w-[56rem] gap-6 sm:grid-cols-2">
            {[
              { title: "Or by the help you have in mind", items: kinds },
              { title: "Or by how you’d pay", items: pay },
            ].map((f) => (
              <div key={f.title}>
                <h3 data-heading="sans" className="text-[14px] font-semibold text-label-secondary">
                  {f.title}
                </h3>
                <ul className="mt-1 flex flex-wrap gap-x-6">
                  {f.items.map((n) => (
                    <li key={n.id}>
                      <Link href={n.href} className={quietLink}>
                        {n.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-[48rem] text-[13.5px] leading-relaxed text-label-tertiary">
            {pickOrderNote("hub")}
            {reviewed ? ` Records last reviewed ${reviewed}.` : ""}
          </p>
        </section>

        {data.placement && (
          <div className="mt-12">
            <SponsoredCard placement={data.placement} source="tools-hub" />
          </div>
        )}

        <section aria-labelledby="kinds-title" className="mt-16 grid gap-4 border-t border-separator pt-10 lg:grid-cols-[minmax(0,0.34fr)_minmax(0,1fr)] lg:gap-12">
          <h2 id="kinds-title" className="hp-heading">
            Not sure what kind of help?
          </h2>
          <div>
            <p className="max-w-[44rem] text-[16px] leading-relaxed text-label-secondary">
              An app, a coach, a therapist and a psychiatrist do different things. See who does what, or answer a few questions for a next step.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-6">
              <Link href="/find-support#who-does-what" className={quietLink}>
                Who does what
              </Link>
              <Link href="/find-support?need=support" className={quietLink}>
                Guided start
              </Link>
            </div>
          </div>
        </section>

        <p className="mt-16 max-w-3xl border-t border-separator pt-6 text-[13px] leading-relaxed text-label-tertiary">
          Educational information, not a diagnosis or a recommendation. Every fact here comes from each product&rsquo;s record; we don&rsquo;t score you, and what you save stays on this device. Looking for software to run a practice?{" "}
          <Link href="/tools/for-clinicians" className="underline underline-offset-2 hover:text-label-secondary">
            Practice software
          </Link>
          .
        </p>
      </div>
      <SavedTray />
    </div>
  );
}
