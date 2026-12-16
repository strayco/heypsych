// src/app/about/sponsorship-policy/page.tsx
// Sponsorship and Editorial Independence Policy

import { Metadata } from "next";
import { Check, X } from "lucide-react";
import { siteConfig } from "@/lib/config/site";
import { ReadingList, ReadingPage, ReadingSection } from "@/components/directory/ReadingPage";

// Slashless canonical for consistency with sitemap
const canonicalUrl = `${siteConfig.url}/about/sponsorship-policy`;

export const metadata: Metadata = {
  title: "Sponsorship & Editorial Independence Policy",
  description:
    "Learn how HeyPsych maintains editorial independence from sponsorship. Our policy ensures sponsored content never influences clinical recommendations or tool evaluations.",
  alternates: {
    canonical: canonicalUrl,
  },
};

const CANNOT: [string, string][] = [
  ["Listing approval or rejection.", "Tools are listed based on eligibility criteria, not payment."],
  ["Clinical review outcomes.", "Clinical assessments are conducted independently."],
  ["Privacy grades.", "Privacy assessments are based on objective criteria."],
  ["Evidence ratings.", "Evidence assessments reflect actual research, not sponsorship."],
  ["Organic search ranking.", "Non-sponsored tool order is based on relevance, not payment."],
  ["Editorial recommendations.", "Articles and guides reflect clinical judgment."],
  ["Search indexability.", "SEO decisions are based on content quality, not sponsorship."],
];

const PROVIDES: [string, string][] = [
  ["Labeled sponsored placements.", "Visibility in designated \u201cSponsored\u201d sections."],
  ["Audience targeting.", "Reach clinicians, patients, or both."],
  ["Category targeting.", "Appear in relevant tool categories."],
  ["Performance reporting.", "Impression and click metrics."],
];

export default function SponsorshipPolicyPage() {
  return (
    <ReadingPage
      title="Sponsorship & editorial independence"
      tone="sage"
      seed="sponsorship-policy"
      trail={[{ label: "About", href: "/about" }]}
      current="Sponsorship policy"
      updated="Last updated: August 2026"
      sections={[
        { id: "commitment", label: "Our commitment" },
        { id: "cannot", label: "What sponsorship cannot influence" },
        { id: "provides", label: "What sponsorship provides" },
        { id: "disclosure", label: "Disclosure standards" },
        { id: "editorial", label: "Editorial review process" },
        { id: "questions", label: "Questions or concerns" },
      ]}
      related={[
        { label: "Review methodology", href: "/about/review-methodology" },
        { label: "Medical review board", href: "/about/medical-review-board" },
        { label: "About HeyPsych", href: "/about" },
      ]}
    >
      <ReadingSection id="commitment" title="Our commitment">
        <p>
          HeyPsych accepts sponsorship and advertising from mental health technology companies. However, we maintain strict separation between commercial relationships and editorial content. This policy explains how we protect the integrity of our recommendations and evaluations.
        </p>
      </ReadingSection>

      <section aria-label="What sponsorship can and cannot do" className="mt-12 grid gap-3 sm:gap-4">
        <div id="cannot" className="scroll-mt-28 rounded-[26px] bg-terracotta-50 p-6 ring-1 ring-terracotta-100 sm:p-8">
          <h2 className="hp-heading text-[24px] sm:text-[28px]">What sponsorship cannot influence</h2>
          <ul className="mt-5 space-y-3.5">
            {CANNOT.map(([lead, rest]) => (
              <li key={lead} className="flex items-start gap-3 text-[16px] leading-relaxed text-label-secondary">
                <span aria-hidden className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-terracotta-500 text-white">
                  <X className="h-3 w-3" strokeWidth={3} />
                </span>
                <span>
                  <strong className="font-semibold text-label-primary">{lead}</strong> {rest}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div id="provides" className="scroll-mt-28 rounded-[26px] bg-botanical-50 p-6 ring-1 ring-botanical-100 sm:p-8">
          <h2 className="hp-heading text-[24px] sm:text-[28px]">What sponsorship provides</h2>
          <ul className="mt-5 space-y-3.5">
            {PROVIDES.map(([lead, rest]) => (
              <li key={lead} className="flex items-start gap-3 text-[16px] leading-relaxed text-label-secondary">
                <span aria-hidden className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-botanical-600 text-white">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                <span>
                  <strong className="font-semibold text-label-primary">{lead}</strong> {rest}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ReadingSection id="disclosure" title="Disclosure standards" className="mt-12">
        <p>All sponsored content is clearly labeled:</p>
        <ReadingList
          items={[
            <>Sponsored placements display a &ldquo;Sponsored&rdquo; label</>,
            <>
              External links from sponsored content use <code className="rounded bg-fill-tertiary px-1.5 py-0.5 text-[14px] text-label-primary">rel=&quot;sponsored&quot;</code>
            </>,
            "Sponsored sections are visually distinct from editorial content",
            "Users can distinguish paid from organic recommendations",
          ]}
        />
      </ReadingSection>

      <ReadingSection id="editorial" title="Editorial review process">
        <p>Our editorial team operates independently from business development:</p>
        <ReadingList
          items={[
            "Clinical reviewers do not know sponsorship status when evaluating tools",
            "Editorial decisions are made before sponsorship is offered",
            "Negative reviews cannot be removed through sponsorship",
            "Tool rankings in organic results are algorithmically determined",
          ]}
        />
      </ReadingSection>

      <ReadingSection id="questions" title="Questions or concerns">
        <p>
          If you have questions about our sponsorship practices or believe you have seen a violation of this policy, please contact us at{" "}
          <a href={`mailto:${siteConfig.email}`} className="font-semibold text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
            {siteConfig.email}
          </a>
          .
        </p>
      </ReadingSection>
    </ReadingPage>
  );
}
