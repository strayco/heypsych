import { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, BookMarked, Phone, Scale } from "lucide-react";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { LEAF_PATHS } from "@/components/brand/Wordmark";

export const metadata: Metadata = {
  alternates: { canonical: "/about" },
  title: "About",
  description:
    "HeyPsych helps people make better mental-health decisions. For patients and families: understand options and find support. For clinicians: build the right practice.",
};

const FOR_YOU = [
  {
    title: "Understand what you're experiencing",
    body: "Plain-language guides to symptoms and conditions, including how they're diagnosed and what to expect from treatment.",
    href: "/conditions",
  },
  {
    title: "Compare treatments",
    body: "Medications, therapies, and other approaches side by side, with the strength of the evidence and common side effects.",
    href: "/treatments",
  },
  {
    title: "Find care",
    body: "A directory of psychiatrists you can search by name, location, and specialty.",
    href: "/psychiatrists",
  },
  {
    title: "Choose apps and tools",
    body: "Digital tools for mood, sleep, stress, and more, compared on evidence, privacy, and price.",
    href: "/tools",
  },
];

const FOR_CLINICIANS = [
  {
    title: "Practice Architect",
    body: "Work out a decision: opening, leaving a job, adding a clinician, or choosing a tool.",
    href: "/architect",
  },
  {
    title: "Compare practice software",
    body: "EHR, billing, telehealth, and documentation tools side by side, with transparent pricing.",
    href: "/tools/for-clinicians",
  },
  {
    title: "Clinical reference",
    body: "Treatment information, condition reference, assessments, and patient education, free to use.",
    href: "/for-clinicians",
  },
];

const TRUST = [
  {
    icon: BadgeCheck,
    title: "Clinical review",
    body: "Clinical pages are reviewed by board-certified psychiatrists on our medical review board, and show when they were last reviewed.",
    link: { label: "Meet the medical review board", href: "/about/medical-review-board" },
  },
  {
    icon: Scale,
    title: "Editorial independence",
    body: "Sponsors can't buy reviews, rankings, or favorable coverage.",
    link: { label: "Read the sponsorship policy", href: "/about/sponsorship-policy" },
  },
  {
    icon: BookMarked,
    title: "Published methodology",
    body: "We document how tools are evaluated: clinical evidence, privacy, pricing, and features.",
    link: { label: "See the review methodology", href: "/about/review-methodology" },
  },
];

function Row({ item, dark = false }: { item: { title: string; body: string; href: string }; dark?: boolean }) {
  return (
    <Link href={item.href} className="group flex min-h-[64px] items-start justify-between gap-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
      <span>
        <span className={`hp-heading block text-[20px] sm:text-[22px] ${dark ? "text-white" : "group-hover:text-evergreen-800"}`}>{item.title}</span>
        <span className={`mt-1 block text-[15px] leading-relaxed ${dark ? "text-white/72" : "text-label-secondary"}`}>{item.body}</span>
      </span>
      <ArrowRight aria-hidden className={`mt-1.5 h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 ${dark ? "text-white/60" : "text-label-tertiary group-hover:text-evergreen-700"}`} />
    </Link>
  );
}

const linkClass = "font-semibold text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700";

export default function AboutPage() {
  return (
    <div>
      <DirectoryIntro
        title="About HeyPsych"
        tone="sage"
        seed="about"
        description="Better mental health starts with better decisions. HeyPsych helps patients, families, and clinicians understand their options and take a clear next step."
      />

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        {/* Why we exist ------------------------------------------------------------ */}
        <section aria-labelledby="why" className="grid gap-8 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6">
            <h2 id="why" className="hp-title text-[30px] sm:text-[38px]">
              Why we exist
            </h2>
            <div className="mt-5 space-y-4 text-[17px] leading-relaxed text-label-secondary">
              <p>
                The hardest part of mental health often isn&apos;t finding information. It&apos;s knowing what to do with it. HeyPsych structures what&apos;s known so you can compare options, understand the tradeoffs, and decide what to do next.
              </p>
            </div>
          </div>
          <figure className="relative isolate overflow-hidden rounded-[30px] bg-ivory p-7 sm:p-10 lg:col-span-6">
            <svg aria-hidden className="absolute -bottom-16 -right-10 -z-10 h-[240px] w-[240px] opacity-[0.14]" viewBox="0 0 64 64">
              <path fill="#8AB98C" d={LEAF_PATHS.sage} />
              <path fill="#1E5640" d={LEAF_PATHS.evergreen} />
            </svg>
            <p className="text-[14px] font-medium text-label-secondary">Everything here is held to one question:</p>
            <blockquote className="hp-title mt-3 max-w-[18ch] text-[32px] text-evergreen-800 sm:text-[44px]">Does this help someone make a decision?</blockquote>
          </figure>
        </section>

        {/* Who it is for --------------------------------------------------------------- */}
        <div className="mt-14 grid gap-3 sm:mt-20 sm:gap-4 lg:grid-cols-12">
          <section aria-labelledby="for-you" className="rounded-[30px] bg-terracotta-50 p-6 sm:p-9 lg:col-span-7">
            <h2 id="for-you" className="hp-title text-[28px] sm:text-[34px]">
              For you and the people you care about
            </h2>
            <ul className="mt-4 divide-y divide-black/[0.06]">
              {FOR_YOU.map((item) => (
                <li key={item.href}>
                  <Row item={item} />
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="for-clinicians" className="relative isolate overflow-hidden rounded-[30px] bg-evergreen-800 p-6 text-white sm:p-9 lg:col-span-5">
            <svg aria-hidden className="absolute -bottom-24 -right-12 -z-10 h-[320px] w-[320px] opacity-[0.12]" viewBox="0 0 64 64">
              <path fill="#8AB98C" d={LEAF_PATHS.sage} />
              <path fill="#FFFFFF" d={LEAF_PATHS.evergreen} />
            </svg>
            <h2 id="for-clinicians" className="hp-title text-[28px] text-white sm:text-[34px]">
              For mental health professionals
            </h2>
            <ul className="mt-4 divide-y divide-white/10">
              {FOR_CLINICIANS.map((item) => (
                <li key={item.href}>
                  <Row item={item} dark />
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* How we stay trustworthy ------------------------------------------------------ */}
        <section aria-labelledby="trust" className="mt-14 sm:mt-20">
          <h2 id="trust" className="hp-title text-[30px] sm:text-[38px]">
            How we stay trustworthy
          </h2>
          <ul className="mt-6 grid gap-x-10 gap-y-8 rounded-[30px] bg-ivory px-6 py-8 sm:px-10 sm:py-10 md:grid-cols-3">
            {TRUST.map((t) => (
              <li key={t.title}>
                <t.icon aria-hidden className="h-7 w-7 text-evergreen-700" />
                <h3 className="mt-4 text-[17px] font-semibold text-label-primary">{t.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{t.body}</p>
                <Link href={t.link.href} className={`mt-3 inline-flex min-h-10 items-center gap-1.5 text-[15px] ${linkClass}`}>
                  {t.link.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Before you rely on anything here ---------------------------------------------- */}
        <section aria-label="Important notes" className="mt-10 grid gap-3 sm:gap-4 md:grid-cols-2">
          <div className="rounded-[24px] bg-surface p-6 ring-1 ring-separator">
            <h2 data-heading="sans" className="text-[16px] font-semibold text-label-primary">
              Not medical advice
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">
              HeyPsych provides decision-support information. It isn&apos;t a substitute for professional medical advice, diagnosis, or treatment. Always talk with a qualified provider about your care.
            </p>
          </div>
          <div className="rounded-[24px] bg-terracotta-50 p-6 ring-1 ring-terracotta-100">
            <h2 data-heading="sans" className="flex items-center gap-2 text-[16px] font-semibold text-label-primary">
              <Phone aria-hidden className="h-4 w-4 text-terracotta-600" /> If you&apos;re in crisis
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">
              Call or text{" "}
              <a href="tel:988" className="font-semibold text-label-primary underline decoration-terracotta-300 underline-offset-4">
                988
              </a>{" "}
              (Suicide &amp; Crisis Lifeline, US), or go to your nearest emergency room.{" "}
              <Link href="/resources/support-community/immediate-crisis" className="font-semibold text-terracotta-800 underline decoration-terracotta-200 underline-offset-4 hover:decoration-terracotta-700">
                More crisis resources
              </Link>
            </p>
          </div>
        </section>

        <p className="mt-10 text-[15px] text-label-secondary">
          General inquiries, media, and partnerships:{" "}
          <a href="mailto:hello@heypsych.com" className={linkClass}>
            hello@heypsych.com
          </a>
        </p>
      </div>
    </div>
  );
}
