// src/app/about/review-methodology/page.tsx
// Review Methodology Page

import { Metadata } from "next";
import { siteConfig } from "@/lib/config/site";
import { ReadingList, ReadingPage, ReadingSection } from "@/components/directory/ReadingPage";

// Slashless canonical for consistency with sitemap
const canonicalUrl = `${siteConfig.url}/about/review-methodology`;

export const metadata: Metadata = {
  title: "Review Methodology",
  description:
    "Learn how HeyPsych evaluates and reviews mental health tools. Our methodology covers clinical evidence, privacy practices, pricing transparency, and user experience.",
  alternates: {
    canonical: canonicalUrl,
  },
};

const CRITERIA = [
  {
    title: "Clinical evidence",
    body: "We note whether tools have peer-reviewed research, clinical trials, or are based on evidence-based practices. We distinguish between FDA-cleared devices, research-backed approaches, and tools without published evidence.",
    ground: "bg-botanical-50 ring-botanical-100",
  },
  {
    title: "Privacy & compliance",
    body: "We assess HIPAA compliance, availability of Business Associate Agreements (BAAs), data handling practices, and privacy policies. Tools that collect sensitive health information receive additional scrutiny.",
    ground: "bg-sky-50 ring-sky-100",
  },
  {
    title: "Pricing transparency",
    body: "We document pricing models, free tiers, and total cost of ownership where available. We verify pricing information directly from vendor websites and update regularly.",
    ground: "bg-caution-50 ring-caution-100",
  },
  {
    title: "Feature assessment",
    body: "We evaluate core features, integrations, platform availability, and how well tools serve their intended use cases. For clinician tools, we assess workflow fit and practice management capabilities.",
    ground: "bg-mist-50 ring-mist-100",
  },
];

const PRIVACY_GRADES: { grade: string; meaning: string; chip: string }[] = [
  { grade: "A+", meaning: "Data stays on your device, no account is needed, and it doesn\u2019t sell or share data for advertising.", chip: "bg-botanical-600 text-white" },
  { grade: "A", meaning: "No sale or ad sharing, you can have your data deleted, and your health information is protected by HIPAA (or kept only on your device).", chip: "bg-botanical-500 text-white" },
  { grade: "B+", meaning: "No sale or ad sharing, and you can have your data deleted.", chip: "bg-sky-600 text-white" },
  { grade: "B", meaning: "No sale or ad sharing, but no clear way to delete your data.", chip: "bg-sky-100 text-sky-800" },
  { grade: "C", meaning: "It sells data or shares it for advertising (including tracking pixels and \u201csharing\u201d under state privacy laws), or a regulator found a problem with its handling of health data in the last five years.", chip: "bg-caution-100 text-caution-800" },
  { grade: "D", meaning: "Both of the above.", chip: "bg-terracotta-100 text-terracotta-800" },
  { grade: "Not yet rated", meaning: "The policy doesn\u2019t say whether it sells or shares data for ads.", chip: "bg-fill-tertiary text-label-secondary" },
];

const RESEARCH_LEVELS: { level: string; meaning: string }[] = [
  { level: "Strong research support", meaning: "At least two randomized controlled trials of the product, or FDA clearance based on trial data." },
  { level: "Some research support", meaning: "At least one randomized or controlled study of the product." },
  { level: "Limited research", meaning: "Published studies without a control group (before-and-after, real-world data)." },
  { level: "Early research", meaning: "Built on an established method (such as CBT, licensed therapy or medication treatment), but no published study of the product itself." },
  { level: "Not independently studied", meaning: "Neither of the above." },
];

export default function ReviewMethodologyPage() {
  return (
    <ReadingPage
      title="Review methodology"
      tone="sage"
      seed="review-methodology"
      trail={[{ label: "About", href: "/about" }]}
      current="Review methodology"
      updated="Last updated: August 2026"
      sections={[
        { id: "how", label: "How we evaluate tools" },
        { id: "criteria", label: "Evaluation criteria" },
        { id: "process", label: "Review process" },
        { id: "privacy", label: "How we grade privacy" },
        { id: "research", label: "How we rate research" },
        { id: "dont", label: "What we don't do" },
        { id: "corrections", label: "Corrections & updates" },
      ]}
      related={[
        { label: "Meet our Medical Review Board", href: "/about/medical-review-board" },
        { label: "Sponsorship policy", href: "/about/sponsorship-policy" },
      ]}
    >
      <ReadingSection id="how" title="How we evaluate tools">
        <p>
          HeyPsych reviews mental health tools using a structured methodology designed for both clinicians and patients. Our evaluations are conducted by our medical review board and editorial team, with input from practicing mental health professionals.
        </p>
      </ReadingSection>

      <ReadingSection id="criteria" title="Evaluation criteria">
        <ul className="grid gap-3 sm:grid-cols-2">
          {CRITERIA.map((c) => (
            <li key={c.title} className={`rounded-[22px] p-5 ring-1 ${c.ground}`}>
              <h3 className="text-[16.5px] font-semibold text-label-primary">{c.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{c.body}</p>
            </li>
          ))}
        </ul>
      </ReadingSection>

      <ReadingSection id="process" title="Review process">
        <ol className="space-y-3">
          {[
            "Initial screening against eligibility criteria",
            "Data collection from public sources and vendor documentation",
            "Clinical review by our medical advisory board when applicable",
            "Editorial review for accuracy and completeness",
            "Regular updates to reflect changes in features, pricing, or evidence",
          ].map((step, i) => (
            <li key={step} className="flex items-start gap-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-[14px] font-semibold text-evergreen-800 ring-1 ring-evergreen-200">{i + 1}</span>
              <span className="pt-1">{step}</span>
            </li>
          ))}
        </ol>
      </ReadingSection>

      <ReadingSection id="privacy" title="How we grade privacy">
        <p>
          We read each app&apos;s privacy policy and check the public regulatory record (FTC, HHS, DOJ, state attorneys general). We record a few facts, then apply a fixed rule, so the same facts always give the same grade. Each profile shows the facts and links the policy we read.
        </p>
        <dl className="divide-y divide-separator rounded-[22px] bg-surface ring-1 ring-separator">
          {PRIVACY_GRADES.map((g) => (
            <div key={g.grade} className="flex items-start gap-4 px-5 py-4">
              <dt className="w-[7.5rem] shrink-0">
                <span className={`inline-flex min-w-10 items-center justify-center rounded-full px-3 py-1 text-[14px] font-semibold ${g.chip}`}>{g.grade}</span>
              </dt>
              <dd className="text-[15px] leading-relaxed text-label-secondary">{g.meaning}</dd>
            </div>
          ))}
        </dl>
      </ReadingSection>

      <ReadingSection id="research" title="How we rate research">
        <p>
          The research level is about studies of that specific app or service, not the method it uses in general. Many services deliver well-proven therapy but have never been studied themselves; we say so. Every study we list has been checked, with a link.
        </p>
        <dl className="divide-y divide-separator rounded-[22px] bg-surface ring-1 ring-separator">
          {RESEARCH_LEVELS.map((r) => (
            <div key={r.level} className="grid gap-1 px-5 py-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-5">
              <dt className="text-[15px] font-semibold text-label-primary">{r.level}</dt>
              <dd className="text-[15px] leading-relaxed text-label-secondary">{r.meaning}</dd>
            </div>
          ))}
        </dl>
        <p>
          Prices, availability and store ratings are read from the vendor&apos;s own pages and the App Store or Google Play, each with the date we checked. Studies funded or written by the company are noted.
        </p>
      </ReadingSection>

      <ReadingSection id="dont" title="What we don't do">
        <ReadingList
          tone="terracotta"
          items={[
            "We don\u2019t accept payment to influence review outcomes",
            "We don\u2019t guarantee favorable coverage in exchange for sponsorship",
            "We don\u2019t provide medical advice or treatment recommendations",
            <>We don&apos;t endorse specific tools as &ldquo;the best&rdquo; for all users</>,
          ]}
        />
      </ReadingSection>

      <ReadingSection id="corrections" title="Corrections & updates">
        <p>
          If you notice an error in our reviews or have updated information about a tool, please contact us. We strive to maintain accurate, current information and will update reviews promptly when provided with verifiable corrections.
        </p>
      </ReadingSection>
    </ReadingPage>
  );
}
