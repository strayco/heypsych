import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SearchBox } from "@/components/search/SearchBox";
import { Illustration } from "@/components/illustrations/Illustration";
import { LEAF_PATHS } from "@/components/brand/Wordmark";
import { ResumePath } from "@/components/path/ResumePath";
import { getLiveConfig } from "@/lib/live/state";
import { ILLUSTRATIONS } from "@/lib/illustrations/registry";

const TITLE = "HeyPsych | Mental health, made clearer";
const DESCRIPTION =
  "Understand mental health conditions and symptoms, compare treatments and medications, find care and support, and design a mental health practice. Plain language, with sources, free.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title: TITLE, description: DESCRIPTION, type: "website", url: "https://heypsych.com" },
  twitter: { images: ["/images/og/heypsych.png?v=20261216"], card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://heypsych.com/#organization",
  name: "HeyPsych",
  url: "https://heypsych.com",
  logo: { "@type": "ImageObject", url: "https://heypsych.com/images/logo.png", width: 512, height: 512 },
  description: "Mental health, made clearer: clinician-reviewed reference on conditions, symptoms, treatments and medications, ways to find care, and decision tools for mental health practice.",
  sameAs: ["https://twitter.com/heypsych", "https://linkedin.com/company/heypsych"],
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://heypsych.com/#website",
  name: "HeyPsych",
  url: "https://heypsych.com",
  description: DESCRIPTION,
  publisher: { "@id": "https://heypsych.com/#organization" },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: "https://heypsych.com/search?q={search_term_string}" },
    "query-input": "required name=search_term_string",
  },
};

/**
 * The four destinations (docs/active/PRODUCT.md §2): invitations into the same
 * world, each with its own scene. Search and the hubs carry the depth.
 */
const DESTINATIONS = [
  { id: "understand", title: "Understand", subtitle: "Conditions and symptoms", href: "/conditions", illustration: "understand" as const, ground: "bg-ivory" },
  { id: "treatment", title: "Treatment", subtitle: "Therapy and medication", href: "/treatments", illustration: "treatment-path" as const, ground: "bg-sky-50" },
  { id: "care", title: "Find care", subtitle: "Professionals and support", href: "/find-support", illustration: "find-care" as const, ground: "bg-terracotta-50" },
  { id: "practice", title: "Practice", subtitle: "Technology and practice design", href: "/practice", illustration: "professional-tools" as const, ground: "bg-teal-50" },
];

/** Concrete starting points, chosen editorially (not a popularity ranking). */
const STARTING_POINTS = [
  { label: "ADHD", href: "/conditions/attention-deficit-hyperactivity-disorder" },
  { label: "Depression", href: "/conditions/major-depressive-disorder" },
  { label: "Anxiety", href: "/conditions/generalized-anxiety-disorder" },
  { label: "Sertraline (Zoloft)", href: "/treatments/sertraline-zoloft" },
  { label: "CBT", href: "/treatments/cognitive-behavioral-therapy" },
  { label: "Finding a therapist", href: "/find-support" },
];

/** Practice Architect's stages, in the order a client moves through a practice. */
const STAGES = [
  { id: "stage-access" as const, label: "Access" },
  { id: "stage-intake" as const, label: "Intake" },
  { id: "stage-care" as const, label: "Care" },
  { id: "stage-payment" as const, label: "Billing" },
  { id: "stage-operations" as const, label: "Operations" },
];

const DECISIONS = [
  { label: "Start my own practice", href: "/architect?plan=start" },
  { label: "Leave a job for private practice", href: "/architect?plan=leave-job" },
  { label: "Add a clinician", href: "/architect?plan=add-clinician" },
];

/** The lede's first sentence, and the rest (shown from a tablet up). The copy itself is live config. */
function splitLede(text: string): { first: string; rest: string } {
  const m = text.match(/^(.+?[.!?])\s+(.+)$/);
  return m ? { first: m[1], rest: m[2] } : { first: text, rest: "" };
}

export default async function HomePage() {
  const live = await getLiveConfig();
  const lede = splitLede(live.copy["home.hero.subtitle"]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />

      <div className="bg-canvas">
        {/* Identity, positioning, search ------------------------------------------- */}
        <section className="mx-auto max-w-[1320px] px-5 pb-7 pt-6 sm:px-8 sm:pb-9 sm:pt-10 lg:pb-11 lg:pt-14">
          <h1 className="hp-display hp-rise">
            Mental health, made{" "}
            <span className="relative inline-block whitespace-nowrap">
              clearer
              <svg aria-hidden viewBox="0 0 300 18" preserveAspectRatio="none" className="absolute -bottom-[0.12em] left-[2%] h-[0.16em] w-[96%] text-terracotta-400">
                <path d="M4 12 C70 4 150 3 296 9" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
            .
          </h1>
          {/* On a phone the lede keeps to its first sentence, so the search and all four destinations fit the first screen. */}
          <p className="hp-lede hp-rise mt-4 max-w-[44rem] [animation-delay:60ms] sm:mt-5">
            {lede.first}
            {lede.rest && <span className="hidden sm:inline"> {lede.rest}</span>}
          </p>
          {/* Raised above the tiles that follow: the entrance animation makes this a layer of its own. */}
          <div className="hp-rise relative z-30 mt-6 max-w-[50rem] [animation-delay:120ms] sm:mt-8">
            <SearchBox variant="hero" placeholder="Try ADHD or Zoloft" />
          </div>
          <div className="mt-3 flex max-w-[50rem] flex-wrap items-baseline gap-x-3.5 text-[15px] sm:mt-3.5 sm:gap-x-4">
            <span className="text-label-tertiary">
              <span className="sm:hidden">Start with</span>
              <span className="hidden sm:inline">Common starting points</span>
            </span>
            {STARTING_POINTS.map((s) => (
              <Link key={s.href + s.label} href={s.href} className="inline-flex min-h-8 items-center font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 transition-colors hover:decoration-evergreen-700">
                {s.label}
              </Link>
            ))}
          </div>
          <p className="mt-1.5 text-[14px] text-label-tertiary sm:mt-2">
            <span className="sm:hidden">In crisis? </span>
            <span className="hidden sm:inline">Need help right now? </span>
            <a href="tel:988" className="font-medium text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-label-primary">
              Call or text 988
            </a>
            <span className="hidden sm:inline"> in the US</span>, any time.
          </p>
        </section>

        <ResumePath flag={live.flags["home.resume-strip"]} />

        {/* Four destinations ------------------------------------------------------- */}
        <section aria-label="Ways in" className="mx-auto max-w-[1320px] px-5 sm:px-8">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12 lg:grid-rows-[300px_300px]">
            {DESTINATIONS.map((d, i) => {
              const tall = i < 2;
              const art = ILLUSTRATIONS[d.illustration];
              return (
                <article
                  key={d.id}
                  className={`group relative isolate overflow-hidden rounded-[30px] ${d.ground} ${
                    i === 0 ? "min-h-[184px] sm:min-h-[300px] lg:col-span-5 lg:row-span-2" : i === 1 ? "min-h-[184px] sm:min-h-[300px] lg:col-span-3 lg:row-span-2" : "min-h-[184px] sm:min-h-[260px] lg:col-span-4"
                  }`}
                >
                  {/* Tall tiles hold a whole scene; wide ones keep it to the right, fading into the ground, so the words sit on clear space. */}
                  <Illustration
                    id={d.illustration}
                    priority={tall}
                    className={`absolute inset-x-0 bottom-0 -z-10 h-[57%] w-full object-cover transition-transform duration-700 ease-out motion-reduce:transition-none ${
                      tall ? "sm:h-[68%] lg:inset-0 lg:h-full group-hover:scale-[1.02]" : "sm:inset-y-0 sm:left-auto sm:right-0 sm:h-full sm:w-[52%] sm:[mask-image:linear-gradient(to_right,transparent,black_30%)] group-hover:scale-[1.03]"
                    }`}
                    style={{ objectPosition: art.focus }}
                    sizes={tall ? "(min-width: 1024px) 42vw, 50vw" : "(min-width: 1024px) 34vw, 50vw"}
                  />
                  <div className={`relative flex h-full flex-col justify-between p-5 sm:p-8 ${tall ? "" : "sm:max-w-[58%]"}`}>
                    <div>
                      <h2 className="hp-title text-[25px] sm:text-[40px]">
                        <Link href={d.href} className="after:absolute after:inset-0 after:-z-10 after:content-[''] focus-visible:outline-none">
                          {d.title}
                        </Link>
                      </h2>
                      <p className="mt-1 text-[13.5px] leading-snug text-label-secondary sm:mt-2 sm:text-[16px]">{d.subtitle}</p>
                    </div>
                    <span aria-hidden className="mt-5 hidden h-11 w-11 items-center justify-center rounded-full bg-evergreen-800 text-white transition-transform group-hover:translate-x-0.5 sm:inline-flex">
                      <ArrowRight className="h-5 w-5" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Practice Architect ------------------------------------------------------ */}
        <section aria-labelledby="architect-title" className="mx-auto max-w-[1320px] px-5 pt-4 sm:px-8">
          <div className="relative isolate mt-4 overflow-hidden rounded-[30px] bg-evergreen-800 px-6 py-9 text-white sm:px-10 lg:py-12">
            <svg aria-hidden className="absolute -bottom-24 -right-10 -z-10 h-[360px] w-[360px] opacity-[0.10]" viewBox="0 0 64 64">
              <path fill="#8AB98C" d={LEAF_PATHS.sage} />
              <path fill="#FFFFFF" d={LEAF_PATHS.evergreen} />
            </svg>
            <div className="grid items-center gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
              <div className="min-w-0">
                <h2 id="architect-title" className="hp-title text-white">
                  Practice Architect
                </h2>
                <p className="mt-3 max-w-[31rem] text-[17px] leading-relaxed text-white/80">
                  Design a practice before you build it: what it would take to open, earn and run, and what each decision would change.
                </p>
                <Link href="/architect" className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-terracotta-400 px-6 text-[15.5px] font-semibold text-evergreen-950 transition-colors hover:bg-terracotta-300">
                  Open Practice Architect <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
                <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[14.5px]">
                  {DECISIONS.map((d) => (
                    <li key={d.href}>
                      <Link href={d.href} className="inline-flex min-h-[36px] items-center text-white/80 underline decoration-white/25 underline-offset-4 hover:text-white hover:decoration-white">
                        {d.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              {/* The practice as Practice Architect sees it: the stages a client moves through. */}
              <ol aria-label="The stages of a practice" className="grid min-w-0 grid-cols-5 gap-2.5 sm:gap-6">
                {STAGES.map((st, i) => (
                  <li key={st.id} className="relative flex min-w-0 flex-col items-center">
                    <span className="block aspect-square w-full max-w-[104px] overflow-hidden rounded-[14px] bg-ivory sm:rounded-[22px]">
                      <Illustration id={st.id} className="h-full w-full object-cover" sizes="104px" />
                    </span>
                    <span className="mt-2 whitespace-nowrap text-center text-[11px] font-medium text-white/85 sm:mt-2.5 sm:text-[14px]">{st.label}</span>
                    {i < STAGES.length - 1 && <ArrowRight aria-hidden className="absolute -right-[20px] top-[calc(50%-18px)] hidden h-4 w-4 text-white/40 sm:block" />}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Credibility, said once ------------------------------------------------- */}
        <section aria-label="How HeyPsych works" className="mx-auto max-w-[1320px] px-5 pb-16 pt-12 sm:px-8 sm:pb-24 lg:pt-16">
          <div className="flex flex-col gap-4 border-t border-separator pt-8 lg:flex-row lg:items-baseline lg:justify-between lg:gap-10">
            <p className="max-w-[50rem] text-[16.5px] leading-relaxed text-label-secondary">
              <strong className="font-semibold text-label-primary">Plain language, with its sources.</strong> Clinical pages cite the guidelines, labels and studies behind them and show when they were last reviewed. No one can pay for a place in a list, a comparison or a search result, and there is nothing to sign up for.
            </p>
            <Link href="/about/review-methodology" className="hp-link shrink-0 text-[15.5px] font-medium">
              How we review
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
