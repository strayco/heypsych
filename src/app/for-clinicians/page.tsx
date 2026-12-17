import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, ClipboardList, FileText, LifeBuoy, Pill, Smartphone, Stethoscope, type LucideIcon } from "lucide-react";
import { PageIntro } from "@/components/brand/PageIntro";
import { Illustration } from "@/components/illustrations/Illustration";
import { ArchitectBand } from "@/components/care/ArchitectBand";
import { jobVisual } from "@/components/care/job-visuals";
import { CLINICIAN_JOBS } from "@/domains/tools/clinician-hub/model";
import { BUTTON, CONTAINER, TONES, type CareTone } from "@/components/care/tones";
import { featureFlags } from "@/lib/config/feature-flags";

export const metadata: Metadata = {
  alternates: { canonical: "/for-clinicians" },
  title: "For Clinicians",
  description:
    "Clinical resources for mental health professionals. Treatment information, digital tools, assessments, and patient education materials.",
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "For Clinicians",
    description:
      "Clinical resources for mental health professionals. Treatment information, digital tools, and patient education.",
  },
};

interface Resource {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  tone: CareTone;
}

/** The clinical reference, grouped by who it is for. */
const GROUPS: { title: string; line: string; items: Resource[] }[] = [
  {
    title: "For your clinical work",
    line: "Reference you can check between sessions.",
    items: [
      {
        id: "treatment-info",
        title: "Treatment information",
        description: "Evidence-based information on medications, therapies, and treatment approaches for mental health conditions.",
        href: "/treatments",
        icon: Pill,
        tone: "sky",
      },
      {
        id: "condition-reference",
        title: "Condition reference",
        description: "Comprehensive information on mental health conditions, diagnostic criteria, and clinical presentations.",
        href: "/conditions",
        icon: BookOpen,
        tone: "mist",
      },
      {
        id: "assessments",
        title: "Assessments and screeners",
        description: "Validated screening instruments and assessment tools for clinical use, with scoring guidance and interpretation resources.",
        href: "/resources?category=assessments-screeners",
        icon: ClipboardList,
        tone: "ochre",
      },
    ],
  },
  {
    title: "For your patients",
    line: "Things to share, in plain language.",
    items: [
      {
        id: "patient-education",
        title: "Patient education resources",
        description: "Materials to help patients understand their conditions and treatment options. Conditions and treatment guides.",
        href: "/conditions",
        icon: FileText,
        tone: "botanical",
      },
      {
        id: "support-resources",
        title: "Support and crisis resources",
        description: "Crisis hotlines, support organizations, and community resources to share with patients.",
        href: "/resources?category=support-community",
        icon: LifeBuoy,
        tone: "terracotta",
      },
      {
        id: "psychiatrists",
        title: "Psychiatrist directory",
        description: "A directory of psychiatrists from the national provider registry (NPPES), by name, location and specialty.",
        href: "/psychiatrists",
        icon: Stethoscope,
        tone: "terracotta",
      },
    ],
  },
  {
    title: "For your practice",
    line: "The software and tools of practice, reviewed.",
    items: [
      {
        id: "digital-tools",
        title: "Clinical tools and technology",
        description: "Review of digital mental health tools including AI scribes, EHR integrations, measurement-based care, and telehealth platforms.",
        href: "/tools/for-clinicians",
        icon: Smartphone,
        tone: "teal",
      },
    ],
  },
];

/**
 * For Clinicians Landing Page
 *
 * A public, account-free page that helps clinicians discover
 * relevant resources on HeyPsych.
 *
 * This page does NOT:
 * - Require login
 * - Offer provider claiming
 * - Advertise unbuilt dashboards
 * - Collect clinician information
 */
export default function ForCliniciansPage() {
  // Check if the page is enabled
  if (!featureFlags.forCliniciansPage) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-canvas">
      <PageIntro
        title="For clinicians"
        object="clinician"
        description="Treatment information, condition reference, assessments, and patient education, free to use. And Practice Architect, for designing the practice itself."
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/architect" className={BUTTON.primary}>
            Build my practice <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
          <Link href="/blueprint" className={BUTTON.secondary}>
            Will my practice work? See the numbers
          </Link>
        </div>
      </PageIntro>

      <div className={`${CONTAINER} pb-24`}>
        {/* The practice --------------------------------------------------------- */}
        <section aria-label="Your practice" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Link
            href="/practice"
            className="group relative isolate flex min-h-[260px] flex-col justify-between overflow-hidden rounded-[30px] bg-teal-50 p-6 ring-1 ring-transparent transition-shadow hover:ring-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-8"
          >
            <Illustration
              id="professional-tools"
              className="absolute inset-y-0 right-0 -z-10 h-full w-[58%] object-cover object-[40%_60%] [mask-image:linear-gradient(to_right,transparent,black_30%)]"
              sizes="(min-width: 1024px) 380px, 60vw"
            />
            <div className="max-w-[60%]">
              <h2 className="hp-title text-[28px] sm:text-[34px]">The practice landscape</h2>
              <p className="mt-2 text-[15.5px] leading-relaxed text-label-secondary">Every part of the work, from the first inquiry to getting paid, and what does each part.</p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-teal-800 group-hover:underline">
              Explore the landscape <ArrowRight aria-hidden className="h-4 w-4" />
            </span>
          </Link>
          <Link
            href="/tools/for-clinicians"
            className="group flex min-h-[260px] flex-col justify-between rounded-[30px] bg-white p-6 ring-1 ring-separator transition-shadow hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-8"
          >
            <div>
              <h2 className="hp-title text-[28px] sm:text-[34px]">Practice software</h2>
              <p className="mt-2 max-w-[28rem] text-[15.5px] leading-relaxed text-label-secondary">EHRs, AI notes, billing, insurance networks and more, by the job each does, with published prices and BAA status.</p>
              <ul aria-hidden className="mt-5 flex flex-wrap gap-2">
                {CLINICIAN_JOBS.map((job) => {
                  const v = jobVisual(job.slug);
                  const t = TONES[v.tone];
                  const JobIcon = v.icon;
                  return (
                    <li key={job.slug} title={job.name} className={`flex h-10 w-10 items-center justify-center rounded-[13px] ${t.well} ${t.icon}`}>
                      <JobIcon className="h-5 w-5" />
                    </li>
                  );
                })}
              </ul>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-evergreen-700 group-hover:underline">
              Compare practice software <ArrowRight aria-hidden className="h-4 w-4" />
            </span>
          </Link>
        </section>

        <div className="mt-3">
          <ArchitectBand
            title="Practice Architect"
            text="Work out a decision about your practice: what it would take, what it would earn and cost, what changes, and what to set up, with every number explained."
          />
        </div>

        {/* The clinical reference ---------------------------------------------- */}
        <section aria-labelledby="reference-title" className="mt-20 sm:mt-24">
          <h2 id="reference-title" className="hp-heading text-[30px] sm:text-[36px]">
            Clinical reference
          </h2>
          <div className="mt-8 grid gap-10 lg:grid-cols-3 lg:gap-8">
            {GROUPS.map((group) => (
              <div key={group.title}>
                <h3 data-heading="sans" className="text-[17px] font-semibold text-label-primary">
                  {group.title}
                </h3>
                <p className="mt-1 text-[14.5px] text-label-secondary">{group.line}</p>
                <ul className="mt-4 space-y-2.5">
                  {group.items.map((r) => {
                    const t = TONES[r.tone];
                    const Icon = r.icon;
                    return (
                      <li key={r.id}>
                        <Link
                          href={r.href}
                          className={`group flex gap-4 rounded-[22px] p-4 ring-1 ring-transparent transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-5 ${t.ground} ${t.ring}`}
                        >
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] ${t.well} ${t.icon}`}>
                            <Icon aria-hidden className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2 text-[16px] font-semibold text-label-primary group-hover:text-evergreen-800">
                              {r.title}
                              <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5" />
                            </span>
                            <span className="mt-1 block text-[14px] leading-snug text-label-secondary">{r.description}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* About the content ------------------------------------------------------ */}
        <section aria-labelledby="content-title" className="mt-20 grid gap-6 rounded-[30px] bg-ivory px-6 py-8 sm:px-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
          <div>
            <h2 id="content-title" className="hp-heading text-[26px] sm:text-[30px]">
              About our content
            </h2>
            <Link href="/about/review-methodology" className={`${BUTTON.quiet} mt-3`}>
              How we review
            </Link>
          </div>
          <div className="space-y-4 text-[15.5px] leading-relaxed text-label-secondary">
            <p>
              HeyPsych content is developed with input from mental health professionals and reviewed for accuracy. We cite primary sources and clearly distinguish between established evidence and emerging research. Our goal is to support—not replace—clinical judgment.
            </p>
            <p className="text-[13.5px] text-label-tertiary">
              HeyPsych provides educational information for healthcare professionals. Content is for informational purposes only and does not constitute medical advice. Clinical decisions should be based on individual patient assessment and current clinical guidelines.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
