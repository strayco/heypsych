/**
 * Reference (/browse)
 *
 * A map of HeyPsych. One search for everything, then three places to go,
 * each in its own colour and with the same picture that marks it on the
 * homepage: understanding what is going on, finding care and support, and
 * running a practice. Below them, a direct route into every condition topic
 * and every kind of treatment. The guided starts sit inside the areas they
 * belong to.
 *
 * Header navigation "Reference" points here.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowLeftRight, Phone } from "lucide-react";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TONE_STYLE } from "@/components/directory/tone";
import { CONDITION_TOPIC_SHORT, TREATMENT_KINDS, conditionTopicTone, treatmentKindTone } from "@/components/directory/topics";
import { Illustration } from "@/components/illustrations/Illustration";
import { SearchBox } from "@/components/search/SearchBox";
import { LEAF_PATHS } from "@/components/brand/Wordmark";
import { CONDITION_CATEGORIES } from "@/lib/config/condition-categories";

export const metadata: Metadata = {
  title: "Reference",
  description:
    "The HeyPsych reference: mental health conditions, symptoms, treatments, apps and tools, care, support communities and guides, and the work of running a practice.",
  alternates: { canonical: "/browse" },
};

interface Area {
  name: string;
  href: string;
  description: string;
}

const UNDERSTAND: Area[] = [
  { name: "Conditions", href: "/conditions", description: "What a condition can feel like, how it's diagnosed, and how it's treated." },
  { name: "Symptoms", href: "/symptoms", description: "Describe what you're noticing in your own words." },
  { name: "Treatments", href: "/treatments", description: "Therapy, medication, and other approaches, side by side." },
  { name: "Learn", href: "/learn", description: "Short, plain-language guides and research explained." },
  { name: "Assessments", href: "/resources/assessments-screeners", description: "Validated screening questionnaires, explained." },
];

const CARE: Area[] = [
  { name: "Find a psychiatrist", href: "/psychiatrists", description: "Search a directory of psychiatrists." },
  { name: "Apps & online care", href: "/tools", description: "Online therapy, psychiatry and apps, matched to what you need and how you'd pay." },
  { name: "Support & community", href: "/resources/support-community", description: "Helplines, organizations, and groups, including for families." },
];

const PRACTICE: Area[] = [
  { name: "The practice landscape", href: "/explore", description: "Every part of running a practice, and the software that does each part." },
  { name: "Practice Architect", href: "/architect", description: "Work out a decision: opening, leaving a job, adding a clinician, or choosing a tool." },
  { name: "Practice software", href: "/tools/for-clinicians", description: "EHRs, AI notes, billing, networks and telehealth, by the job each does." },
  { name: "Clinical reference", href: "/for-clinicians", description: "Treatment information, condition reference, and assessments." },
];

function AreaRow({ area, tone = "light" }: { area: Area; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <Link
      href={area.href}
      className={`group flex min-h-[64px] items-center gap-4 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${dark ? "focus-visible:ring-botanical-300" : ""}`}
    >
      <span className="min-w-0 flex-1">
        <span className={`hp-heading block text-[21px] sm:text-[23px] ${dark ? "text-white" : "group-hover:text-evergreen-800"}`}>{area.name}</span>
        <span className={`mt-0.5 block text-[14.5px] leading-snug ${dark ? "text-white/70" : "text-label-secondary"}`}>{area.description}</span>
      </span>
      <ArrowRight aria-hidden className={`h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 ${dark ? "text-white/60" : "text-label-tertiary group-hover:text-evergreen-700"}`} />
    </Link>
  );
}

export default function BrowsePage() {
  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title="Reference"
        tone="sage"
        seed="reference"
        description="Everything on HeyPsych, in one place. Search it, or start from one of the areas below; each links to the others when it helps."
        compact
      >
        <SearchBox variant="hero" placeholder="Search conditions, medications, care…" />
      </DirectoryIntro>

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
          {/* Understand -------------------------------------------------------- */}
          <section aria-labelledby="area-understand" className="relative isolate overflow-hidden rounded-[30px] bg-ivory p-6 sm:p-8 lg:col-span-7">
            <Illustration
              id="understand"
              priority
              className="absolute inset-y-0 right-0 -z-10 hidden h-full w-[42%] object-cover object-[66%_50%] [mask-image:linear-gradient(to_right,transparent,black_38%)] md:block"
              sizes="(min-width: 1024px) 26vw, 40vw"
            />
            <div className="md:max-w-[60%]">
              <h2 id="area-understand" className="hp-title text-[30px] sm:text-[38px]">
                Understand what&apos;s going on
              </h2>
              <ul className="mt-4 divide-y divide-black/[0.06]">
                {UNDERSTAND.map((a) => (
                  <li key={a.href}>
                    <AreaRow area={a} />
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Find care ---------------------------------------------------------- */}
          <section aria-labelledby="area-care" className="relative isolate flex flex-col overflow-hidden rounded-[30px] bg-terracotta-50 p-6 sm:p-8 lg:col-span-5">
            <Illustration
              id="find-care"
              className="absolute right-0 top-0 -z-10 hidden h-[190px] w-[62%] object-cover object-[80%_40%] [mask-image:linear-gradient(to_bottom_left,black_35%,transparent_80%)] sm:block"
              sizes="(min-width: 1024px) 20vw, 50vw"
            />
            <h2 id="area-care" className="hp-title max-w-[12ch] text-[30px] sm:text-[38px]">
              Find care and support
            </h2>
            <Link
              href="/find-support"
              className="mt-6 inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-evergreen-800 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-900"
            >
              Find my way <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
            <p className="mt-2 text-[13.5px] text-label-secondary">A short guided start, for you or someone you care about.</p>
            <ul className="mt-4 divide-y divide-black/[0.06]">
              {CARE.map((a) => (
                <li key={a.href}>
                  <AreaRow area={a} />
                </li>
              ))}
            </ul>
            <a href="tel:988" className="mt-auto flex items-center gap-3 rounded-[20px] bg-surface/80 px-4 py-3.5 text-[14.5px] text-label-primary ring-1 ring-terracotta-100 hover:bg-surface sm:mt-6">
              <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta-400 text-white">
                <Phone className="h-4 w-4" />
              </span>
              <span>
                In crisis? <span className="font-semibold underline decoration-terracotta-300 underline-offset-4">Call or text 988</span>, any time in the US.
              </span>
            </a>
          </section>

          {/* Run a practice ----------------------------------------------------- */}
          <section aria-labelledby="area-practice" className="relative isolate overflow-hidden rounded-[30px] bg-evergreen-800 p-6 text-white sm:p-10 lg:col-span-12">
            <svg aria-hidden className="absolute -bottom-28 -right-12 -z-10 h-[380px] w-[380px] opacity-[0.12]" viewBox="0 0 64 64">
              <path fill="#8AB98C" d={LEAF_PATHS.sage} />
              <path fill="#FFFFFF" d={LEAF_PATHS.evergreen} />
            </svg>
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.6fr)] lg:gap-14">
              <div>
                <h2 id="area-practice" className="hp-title text-[30px] text-white sm:text-[38px]">
                  Run a practice
                </h2>
                <p className="mt-3 max-w-[26rem] text-[16px] leading-relaxed text-white/75">The work of a mental health practice, the software that does each part, and a way to plan your own.</p>
                <Link
                  href="/architect"
                  className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 text-[15px] font-semibold text-evergreen-900 transition-colors hover:bg-ivory"
                >
                  Build my practice <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </div>
              <ul className="grid gap-x-10 divide-y divide-white/10 sm:grid-cols-2 sm:divide-y-0">
                {PRACTICE.map((a) => (
                  <li key={a.href} className="sm:border-t sm:border-white/10">
                    <AreaRow area={a} tone="dark" />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        {/* Straight to a topic --------------------------------------------------- */}
        <div className="mt-16 grid gap-12 lg:mt-20 lg:grid-cols-12 lg:gap-14">
          <section aria-labelledby="topics" className="lg:col-span-8">
            <h2 id="topics" className="hp-heading text-[26px] sm:text-[30px]">
              Conditions by topic
            </h2>
            <ul className="mt-5 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
              {CONDITION_CATEGORIES.map((c) => (
                <li key={c.slug} className="border-t border-separator">
                  <Link href={c.href} className="group flex min-h-12 items-center gap-2.5 py-3 text-[15px] text-label-primary">
                    <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${TONE_STYLE[conditionTopicTone(c.slug)].dot}`} />
                    <span className="decoration-evergreen-300 underline-offset-4 group-hover:text-evergreen-800 group-hover:underline">{CONDITION_TOPIC_SHORT[c.slug] ?? c.displayTitle}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="kinds" className="lg:col-span-4">
            <h2 id="kinds" className="hp-heading text-[26px] sm:text-[30px]">
              Treatments by kind
            </h2>
            <ul className="mt-5 grid grid-cols-2 gap-x-6 lg:grid-cols-1">
              {TREATMENT_KINDS.map((k) => (
                <li key={k.id} className="border-t border-separator">
                  <Link href={k.href} className="group flex min-h-12 items-center gap-2.5 py-3 text-[15px] text-label-primary">
                    <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${TONE_STYLE[treatmentKindTone(k.id)].dot}`} />
                    <span className="decoration-evergreen-300 underline-offset-4 group-hover:text-evergreen-800 group-hover:underline">{k.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/treatments/compare" className="mt-4 inline-flex min-h-10 items-center gap-2 text-[15px] font-semibold text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              <ArrowLeftRight aria-hidden className="h-4 w-4" /> Compare two treatments
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
