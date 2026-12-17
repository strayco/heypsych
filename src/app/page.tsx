import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, BookMarked, Lock, Scale } from "lucide-react";
import { SearchBox } from "@/components/search/SearchBox";
import { Illustration } from "@/components/illustrations/Illustration";
import { LEAF_PATHS } from "@/components/brand/Wordmark";
import { ResumePath } from "@/components/path/ResumePath";
import { getLiveConfig } from "@/lib/live/state";
import { CONDITION_CATEGORIES } from "@/lib/config/condition-categories";

const TITLE = "HeyPsych | Mental health, made clearer";
const DESCRIPTION =
  "Understand mental health conditions and symptoms, compare treatments and medications, find care and support, and explore the tools of mental health practice. Plain language, reviewed by clinicians, free.";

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

/** The four ways in, each with the few places most people go next. */
const PATHWAYS = [
  {
    id: "understand",
    title: "Understand",
    subtitle: "Conditions and symptoms",
    href: "/conditions",
    illustration: "understand" as const,
    ground: "bg-ivory",
    links: [
      { label: "ADHD", href: "/conditions/attention-deficit-hyperactivity-disorder" },
      { label: "Depression", href: "/conditions/major-depressive-disorder" },
      { label: "Anxiety", href: "/conditions/generalized-anxiety-disorder" },
      { label: "Start from a symptom", href: "/symptoms" },
    ],
  },
  {
    id: "treatment",
    title: "Treatment",
    subtitle: "Therapy and medication",
    href: "/treatments",
    illustration: "treatment-path" as const,
    ground: "bg-sky-50",
    links: [
      { label: "Medications", href: "/treatments/medications" },
      { label: "Therapies", href: "/treatments/therapy" },
      { label: "Compare two", href: "/treatments/compare" },
    ],
  },
  {
    id: "care",
    title: "Find care",
    subtitle: "Professionals and support",
    href: "/find-support",
    illustration: "find-care" as const,
    ground: "bg-terracotta-50",
    links: [
      { label: "Guided start", href: "/find-support" },
      { label: "Find a psychiatrist", href: "/psychiatrists" },
    ],
  },
  {
    id: "tools",
    title: "Professional tools",
    subtitle: "Technology and workflows",
    href: "/practice",
    illustration: "professional-tools" as const,
    ground: "bg-teal-50",
    links: [
      { label: "The practice landscape", href: "/practice" },
      { label: "Practice software", href: "/tools/for-clinicians" },
    ],
  },
];

const DECISIONS = [
  { label: "Start my own practice", href: "/architect?plan=start" },
  { label: "Leave a job for private practice", href: "/architect?plan=leave-job" },
  { label: "Add a clinician", href: "/architect?plan=add-clinician" },
  { label: "Choose or replace one tool", href: "/architect?plan=choose-tool" },
];

const SHORT_NAMES: Record<string, string> = {
  "mood-depression": "Depression and bipolar",
  "anxiety-fear": "Anxiety and panic",
  "attention-learning": "ADHD and learning",
  "trauma-stress": "Trauma and PTSD",
  "obsessive-compulsive": "OCD and related",
  "eating-body-image": "Eating and body image",
  "psychotic-disorders": "Psychosis",
  "personality-disorders": "Personality",
  "substance-use-disorders": "Substance use",
  "autism-development": "Autism and development",
  "dementia-memory": "Memory and dementia",
  "behavioral-disorders": "Behavior",
  "sleep-disorders": "Sleep",
  "sexual-health": "Sexual health",
  "dissociative-disorders": "Dissociation",
  "somatic-health-anxiety": "Health anxiety",
};

export default async function HomePage() {
  const live = await getLiveConfig();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />

      <div className="bg-canvas">
        {/* Orientation and search ------------------------------------------------ */}
        <section className="mx-auto max-w-[1320px] px-5 pb-10 pt-10 sm:px-8 lg:pb-14 lg:pt-16">
          <h1 className="hp-display hp-rise text-[46px] sm:text-[66px] lg:text-[84px]">
            Mental health, made{" "}
            <span className="relative inline-block whitespace-nowrap">
              clearer
              <svg aria-hidden viewBox="0 0 300 18" preserveAspectRatio="none" className="absolute -bottom-[0.12em] left-[2%] h-[0.16em] w-[96%] text-terracotta-400">
                <path d="M4 12 C70 4 150 3 296 9" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
            .
          </h1>
          <p className="hp-lede hp-rise mt-6 max-w-[38rem] [animation-delay:60ms]">
            {live.copy["home.hero.subtitle"]}
          </p>
          {/* Raised above the tiles that follow: the entrance animation makes this a layer of its own. */}
          <div className="hp-rise relative z-30 mt-8 [animation-delay:120ms]">
            <SearchBox variant="hero" placeholder="Try ADHD or Zoloft" />
          </div>
          <p className="mt-4 text-[14px] text-label-tertiary">
            Need help right now?{" "}
            <a href="tel:988" className="font-medium text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-label-primary">
              Call or text 988
            </a>{" "}
            in the US, any time.
          </p>
        </section>

        <ResumePath flag={live.flags["home.resume-strip"]} />

        {/* Four ways in ------------------------------------------------------------ */}
        <section aria-label="Ways in" className="mx-auto max-w-[1320px] px-5 sm:px-8">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12 lg:grid-rows-[292px_292px]">
            {PATHWAYS.map((p, i) => {
              const tall = i < 2;
              return (
                <article
                  key={p.id}
                  className={`group relative isolate overflow-hidden rounded-[30px] ${p.ground} ${
                    i === 0 ? "min-h-[208px] sm:min-h-[380px] lg:col-span-5 lg:row-span-2" : i === 1 ? "min-h-[208px] sm:min-h-[380px] lg:col-span-3 lg:row-span-2" : "min-h-[208px] sm:min-h-[236px] lg:col-span-4"
                  }`}
                >
                  {/* Tall cards hold a whole scene; wide ones keep the scene to the right, fading into the ground, so the words always sit on clear space. */}
                  <Illustration
                    id={p.illustration}
                    priority={tall}
                    className={
                      // On a phone every tile keeps its scene in the lower part, under the words.
                      `absolute inset-x-0 bottom-0 -z-10 h-[60%] w-full object-cover transition-transform duration-700 ease-out motion-reduce:transition-none ${
                        tall
                          ? `sm:inset-0 sm:h-full group-hover:scale-[1.02] ${i === 0 ? "object-[68%_40%] sm:object-[68%_50%]" : "object-[62%_100%]"}`
                          : `sm:inset-y-0 sm:left-auto sm:right-0 sm:h-full sm:w-[58%] sm:[mask-image:linear-gradient(to_right,transparent,black_28%)] group-hover:scale-[1.03] ${i === 2 ? "object-[84%_45%] sm:object-[84%_55%]" : "object-[56%_58%] sm:object-[56%_62%]"}`
                      }`
                    }
                    sizes={tall ? "(min-width: 1024px) 40vw, 100vw" : "(min-width: 1024px) 34vw, 60vw"}
                  />
                  <div className={`relative flex h-full flex-col justify-between p-4 sm:p-7 ${tall ? "" : "sm:max-w-[56%]"}`}>
                    <div>
                      <h2 className="hp-title text-[23px] sm:text-[36px]">
                        <Link href={p.href} className="after:absolute after:inset-0 after:-z-10 after:content-[''] focus-visible:outline-none">
                          {p.title}
                        </Link>
                      </h2>
                      <p className="mt-1 text-[13px] leading-snug text-label-secondary sm:mt-1.5 sm:text-[15.5px]">{p.subtitle}</p>
                    </div>
                    <ul className="relative z-10 mt-6 hidden flex-wrap gap-2 sm:flex">
                      {p.links.map((l) => (
                        <li key={l.href}>
                          <Link href={l.href} className="inline-flex rounded-full bg-white/90 px-3.5 py-1.5 text-[13.5px] font-medium text-label-primary shadow-subtle transition-colors hover:bg-white">
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
          {/* On a phone the places most people go next are one row away, labelled so they read as shortcuts. */}
          <p className="mt-4 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-label-tertiary sm:hidden">Go straight to</p>
          <ul className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:hidden [&::-webkit-scrollbar]:hidden">
            {PATHWAYS.flatMap((p) => p.links).map((l) => (
              <li key={l.href} className="shrink-0">
                <Link href={l.href} className="inline-flex rounded-full border border-separator-opaque bg-white px-3.5 py-2 text-[14px] font-medium text-label-primary">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Practice Architect ------------------------------------------------------ */}
        <section className="mx-auto max-w-[1320px] px-5 pt-4 sm:px-8">
          <div className="relative isolate mt-4 overflow-hidden rounded-[30px] bg-evergreen-800 px-6 py-9 text-white sm:px-10 lg:py-11">
            <svg aria-hidden className="absolute -bottom-24 -right-10 -z-10 h-[360px] w-[360px] opacity-[0.12]" viewBox="0 0 64 64">
              <path fill="#8AB98C" d={LEAF_PATHS.sage} />
              <path fill="#FFFFFF" d={LEAF_PATHS.evergreen} />
            </svg>
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
              <div>
                <h2 className="hp-title text-[34px] text-white sm:text-[42px]">Practice Architect</h2>
                <p className="mt-3 max-w-[30rem] text-[16.5px] leading-relaxed text-white/80">
                  Work out a decision about your practice: what it would take, what it would earn and cost, what changes, and what to set up, with every number explained.
                </p>
                <Link href="/architect" className="mt-6 inline-flex items-center gap-2 rounded-full bg-surface px-5 py-3 text-[15px] font-semibold text-evergreen-900 transition-colors hover:bg-ivory">
                  Open Practice Architect <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </div>
              <div>
                <p className="text-[13px] font-semibold uppercase tracking-[0.09em] text-white/60">Start from your decision</p>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {DECISIONS.map((d) => (
                    <li key={d.href}>
                      <Link href={d.href} className="group flex items-center justify-between gap-3 rounded-[18px] bg-white/[0.08] px-4 py-3.5 text-[15px] font-medium text-white ring-1 ring-white/15 transition-colors hover:bg-white/[0.14]">
                        {d.label}
                        <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-white/60 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* The reference ------------------------------------------------------------- */}
        <section aria-labelledby="reference-title" className="mx-auto max-w-[1320px] px-5 pb-6 pt-16 sm:px-8 lg:pt-20">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)]">
            <div>
              <h2 id="reference-title" className="hp-title text-[32px] sm:text-[38px]">
                The reference
              </h2>
              <p className="mt-3 max-w-[24rem] text-[16px] leading-relaxed text-label-secondary">
                Conditions, medications, therapies and assessments, each in plain language first, with the clinical detail a click away.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-medium">
                <Link href="/treatments/medications" className="text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                  Medications
                </Link>
                <Link href="/treatments/therapy" className="text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                  Therapies
                </Link>
                <Link href="/resources/assessments-screeners" className="text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                  Assessments
                </Link>
              </div>
              {/* Education: the guides, as their own way in. */}
              <Link href="/learn" className="group mt-7 flex items-center gap-4 rounded-[24px] bg-ivory p-3 pr-5 ring-1 ring-ivory-deep transition-shadow hover:shadow-elevated">
                <span className="relative h-[84px] w-[104px] shrink-0 overflow-hidden rounded-[18px] bg-paper">
                  <Illustration id="learn" className="h-full w-full object-cover object-[50%_55%]" sizes="104px" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[21px] leading-tight text-label-primary">Guides</span>
                  <span className="mt-0.5 block text-[13.5px] leading-snug text-label-secondary">Plain-language articles on conditions, therapies, self-help and new research.</span>
                </span>
                <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
              {CONDITION_CATEGORIES.map((c, i) => (
                <li key={c.slug} className={`border-t border-separator ${i >= 8 ? "hidden sm:block" : ""}`}>
                  <Link href={c.href} className="group flex items-center justify-between gap-2 py-3.5 text-[15px] text-label-primary">
                    <span className="group-hover:text-evergreen-800">{SHORT_NAMES[c.slug] ?? c.displayTitle}</span>
                    <ArrowRight aria-hidden className="h-3.5 w-3.5 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                  </Link>
                </li>
              ))}
              <li className="col-span-2 border-t border-separator pt-3.5 sm:hidden">
                <Link href="/conditions" className="text-[15px] font-medium text-evergreen-700">
                  All {CONDITION_CATEGORIES.length} topics
                </Link>
              </li>
            </ul>
          </div>
        </section>

        {/* How HeyPsych works ------------------------------------------------------- */}
        <section aria-label="How HeyPsych works" className="mx-auto max-w-[1320px] px-5 pb-24 pt-14 sm:px-8">
          <ul className="grid grid-cols-2 gap-x-5 gap-y-6 rounded-[30px] bg-ivory px-5 py-7 sm:px-10 sm:py-8 lg:grid-cols-4">
            {[
              { icon: BadgeCheck, title: "Reviewed by clinicians", text: "Clinical pages are reviewed by psychiatrists and clinicians, and dated.", href: "/about/review-methodology" },
              { icon: BookMarked, title: "Sources on every page", text: "Claims link to the guidelines, labels and studies they come from." },
              { icon: Scale, title: "Rankings are not for sale", text: "No vendor can pay to change a recommendation; sponsored items are labelled." },
              { icon: Lock, title: "Yours stays yours", text: "Free, no account needed. What you enter in Practice Architect stays in your browser." },
            ].map((t) => (
              <li key={t.title}>
                <t.icon aria-hidden className="h-6 w-6 text-evergreen-700" />
                <p className="mt-3 text-[15.5px] font-semibold text-label-primary">{t.href ? <Link href={t.href} className="hover:underline">{t.title}</Link> : t.title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-label-secondary sm:text-[14px]">{t.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
