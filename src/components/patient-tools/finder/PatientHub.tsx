/**
 * /tools and the need pages (/tools/anxiety-stress, …): the patient side of
 * Apps & Tools.
 *
 * People come looking for something, not to fill in a form, so the page
 * leads with search for people who already know what they want, crisis help
 * in plain sight, then the support ladder (stepped care: pick a level of
 * support, look through what's on your mind and how you'd pay, see what it
 * looks like, what it costs and the options on it), direct routes, and
 * head-to-heads. The crisis line and an A–Z of every app are always in the
 * server HTML.
 */

import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { PageIntro } from "@/components/brand/PageIntro";
import { NEEDS, type NeedDefinition } from "@/domains/patient-tools/finder/model";
import { INTENTS, glance, matchesIntent } from "@/domains/patient-tools/shelves/model";
import type { PatientFinderData } from "@/lib/tools/patient-finder-data";
import { formatReviewDate } from "@/domains/tools/clinician-hub/model";
import { GlanceStrip, IntentTiles } from "@/components/patient-tools/shelves/Shelves";
import { AppSearch } from "@/components/patient-tools/shelves/AppSearch";
import { SavedTray } from "@/components/patient-tools/shelves/SavedTray";
import { SupportLadder } from "@/components/patient-tools/ladder/SupportLadder";
import { PairList } from "@/components/care/Pairs";
import { CONTAINER } from "@/components/care/tones";

export function CrisisLine({ crisis }: { crisis: PatientFinderData["crisis"] }) {
  const textLine = crisis.find((c) => c.slug === "crisis-text-line");
  return (
    <aside aria-label="Crisis support" className="flex flex-col gap-2 rounded-[22px] bg-terracotta-50 px-5 py-4 ring-1 ring-terracotta-100 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p className="flex items-start gap-3 text-[15.5px] leading-snug text-label-primary">
        <span aria-hidden className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-terracotta-500 text-white">
          <Phone className="h-4 w-4" />
        </span>
        <span>
          <span className="font-semibold">In crisis, or thinking about suicide?</span> In the US, call or text{" "}
          <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-300 underline-offset-4 hover:decoration-terracotta-700">
            988
          </a>
          , any time.
        </span>
      </p>
      {textLine && (
        <Link href={textLine.href} className="inline-flex min-h-[40px] shrink-0 items-center gap-1 pl-11 text-[14px] font-medium text-terracotta-800 hover:underline sm:pl-0">
          Other crisis lines <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
      )}
    </aside>
  );
}

export function HowThisWorks() {
  return (
    <p className="mt-10 max-w-3xl text-[13px] leading-relaxed text-label-tertiary">
      How this works: every shelf, count and filter comes from facts on each app&rsquo;s record (what it&rsquo;s for, the kind of help, how you pay, the listed price). We don&rsquo;t diagnose or score you, and what you save stays on this device. If a link ever earns us something, or a spot is sponsored, it&rsquo;s labelled, and it never changes which apps appear or their order.
    </p>
  );
}

export function AllAppsIndex({ apps, label }: { apps: { slug: string; name: string; href: string }[]; label: string }) {
  const index = [...apps].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section aria-labelledby="index-title" className="mt-16">
      <details className="group rounded-[24px] bg-white px-5 py-1 ring-1 ring-separator sm:px-7">
        <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
          <h2 id="index-title" data-heading="sans" className="text-[17px] font-semibold text-label-primary">
            {label}, A–Z <span className="font-normal text-label-tertiary">({index.length})</span>
          </h2>
          <span aria-hidden="true" className="text-[20px] text-label-tertiary transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <ul className="columns-1 gap-8 pb-6 pt-2 sm:columns-2 lg:columns-4">
          {index.map((app) => (
            <li key={app.slug} className="break-inside-avoid">
              <Link href={app.href} className="inline-flex min-h-[32px] items-center text-[15px] text-label-secondary hover:text-label-primary hover:underline hover:decoration-separator-opaque hover:underline-offset-4">
                {app.name}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function SectionTitle({ id, title, line }: { id: string; title: string; line?: string }) {
  return (
    <div>
      <h2 id={id} className="hp-heading text-[28px] sm:text-[34px]">
        {title}
      </h2>
      {line && <p className="mt-2 max-w-[40rem] text-[16px] leading-relaxed text-label-secondary">{line}</p>}
    </div>
  );
}

const needChip =
  "inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator transition-shadow hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function PatientHub({ data, need }: { data: PatientFinderData; need: NeedDefinition | null }) {
  const reviewed = formatReviewDate(data.lastReviewed);
  const inScope = need ? data.apps.filter((a) => a.needs.includes(need.id)) : data.apps;
  const comparisons = need ? data.comparisons.filter((c) => c.needs.includes(need.id)) : data.comparisons;
  const intentCounts = Object.fromEntries(INTENTS.map((i) => [i.id, data.apps.filter((a) => matchesIntent(a, i)).length]));
  const needCounts = Object.fromEntries(NEEDS.map((n) => [n.id, data.apps.filter((a) => a.needs.includes(n.id)).length]));
  const priceOf = (slug: string) => data.prices[slug] ?? null;
  const slugByName = Object.fromEntries(data.apps.map((a) => [a.name, a.slug] as const));

  return (
    <div className="min-h-screen bg-canvas">
      <PageIntro
        title={need ? need.title : "Find the right kind of help"}
        object="tools"
        parent={need ? { label: "Apps and online care", href: "/tools" } : undefined}
        description={need ? need.line : "From an app you use on your own to a psychiatrist online. See what each level of support looks like, what it costs, and good places to start."}
        footnote={`${inScope.length} apps and services.${reviewed ? ` Most recent review ${reviewed}.` : ""} Information, not medical advice.`}
      >
        <AppSearch apps={inScope} placeholder={need ? `Search ${inScope.length} options by name or word` : "Try “sleep”, “free” or “Talkspace”"} />
        {!need && (
          <Link href="/tools/for-clinicians" className="mt-4 inline-flex min-h-[36px] items-center gap-1 text-[14px] text-label-secondary hover:text-label-primary hover:underline">
            Running a practice? Practice software <ArrowRight aria-hidden className="h-3.5 w-3.5" />
          </Link>
        )}
      </PageIntro>

      <div className={`${CONTAINER} pb-24`}>
        <CrisisLine crisis={data.crisis} />

        {need && (
          <section aria-label="At a glance" className="mt-6">
            <GlanceStrip glance={glance(inScope, priceOf)} />
          </section>
        )}

        <section aria-labelledby="ladder-title" className="mt-12 sm:mt-14">
          <SectionTitle
            id="ladder-title"
            title={need ? `Support for ${need.label.toLowerCase()}, step by step` : "How much support do you want?"}
            line={need ? undefined : "Every level of care, from on your own to a prescriber. Look through it your way."}
          />
          <div className="mt-6">
            <SupportLadder apps={inScope} prices={data.prices} fixedNeed={need?.id ?? null} placement={data.placement} />
          </div>
        </section>

        {!need && (
          <section aria-labelledby="straight-title" className="mt-20 sm:mt-24">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,2fr)] lg:gap-12">
              <div className="min-w-0">
                <SectionTitle id="straight-title" title="Or go straight to it" line="The kind of help you already have in mind, or what&rsquo;s on your mind." />
              </div>
              <div className="min-w-0">
                <IntentTiles intents={INTENTS} counts={intentCounts} />
                <nav aria-label="By what's going on" className="mt-5">
                  <ul className="flex flex-wrap gap-2">
                    {NEEDS.map((n) => (
                      <li key={n.id}>
                        <Link href={n.href} className={needChip}>
                          {n.label} <span className="text-[13px] tabular-nums text-label-tertiary">{needCounts[n.id]}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            </div>
          </section>
        )}

        {comparisons.length > 0 && (
          <section id="compare" aria-labelledby="compare-title" className="mt-20 scroll-mt-28 sm:mt-24">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,2fr)] lg:gap-12">
              <div className="min-w-0">
                <SectionTitle id="compare-title" title="Head-to-heads" line="Two popular options, side by side. Or save any two and compare them." />
              </div>
              <div className="min-w-0">
                <PairList pairs={comparisons.map((c) => ({ href: c.href, label: c.label, slugs: slugByName }))} />
              </div>
            </div>
          </section>
        )}

        {need && (
          <nav aria-labelledby="other-needs-title" className="mt-20">
            <h2 id="other-needs-title" className="hp-heading text-[24px] sm:text-[28px]">
              Something else on your mind?
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {NEEDS.filter((n) => n.id !== need.id).map((n) => (
                <li key={n.id}>
                  <Link href={n.href} className={needChip}>
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <AllAppsIndex apps={inScope} label={need ? "Every option for this" : "Every app and service we cover"} />
        <HowThisWorks />
      </div>
      <SavedTray />
    </div>
  );
}
