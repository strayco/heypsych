/**
 * For vendors: keeping a product's profile accurate.
 *
 * Free, and evidence-based: a correction goes through the foundry's
 * process for product facts (a public source, the exact words checked
 * against it, a person's approval, the source shown on the profile). Nothing a vendor pays
 * for changes a list's order, a comparison, a fit score, a review or what
 * Practice Architect suggests. See the sponsorship policy.
 *
 * URL: /tools/claim
 */

import { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Mail, X } from "lucide-react";
import { siteConfig } from "@/lib/config/site";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { Pathway } from "@/components/visual/Pathway";
import type { PathwayStep } from "@/domains/visual/schema";

export const metadata: Metadata = {
  title: "Correct your product's profile | For software vendors",
  description:
    "Vendors can correct their product's HeyPsych profile for free, with a public source for each fact. Paying never changes rankings, comparisons, reviews or recommendations.",
  alternates: {
    canonical: `${siteConfig.url}/tools/claim`,
  },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Correct your product's profile on HeyPsych",
    description: "Free corrections, each checked against a public source. Rankings and reviews are not for sale.",
    url: `${siteConfig.url}/tools/claim`,
    images: ["/images/og/heypsych.png?v=20261216"],
  },
};

/** How a correction reaches a profile: the evidence process every fact goes through. */
const STEPS: PathwayStep[] = [
  { id: "send", title: "You send the fact and where it is published", detail: "A price, plan, integration, compliance document or feature, with a link to the page that states it." },
  { id: "check", title: "We check the source says it", detail: "The exact words are recorded and checked against the page before anything changes." },
  { id: "approve", title: "A person approves it", detail: "Every change is reviewed by a person before it is published. Nothing is published automatically." },
  { id: "publish", title: "The profile updates, source shown", detail: "Readers can see where each fact comes from and when it was last checked." },
];

const CAN = [
  "Correct prices, plans and what each plan includes, with the page that states them",
  "Add integrations, compliance documents (such as a BAA or SOC 2 report) and new features",
  "Tell us about a product we do not list yet",
  "Point out anything on your profile that is wrong or out of date",
];

const CANNOT = [
  "A place in our lists, comparisons or search results",
  "A better fit, review or recommendation, in the directory or in Practice Architect",
  "A “Featured”, “Verified” or “Recommended” label",
  "Removal of accurate information, including trade-offs",
];

export default function VendorClaimPage() {
  const mail = `mailto:${siteConfig.email}?subject=${encodeURIComponent("Product profile correction")}`;
  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title="Keep your product’s profile accurate"
        tone="mist"
        seed="vendors"
        trail={[{ label: "Practice software", href: "/tools/for-clinicians" }]}
        current="For vendors"
        description="Every fact on a HeyPsych profile, from prices to BAA status, carries its source. If something about your product is wrong or out of date, send us the correction and where it is published. It is free."
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <a href={mail} className="inline-flex items-center gap-2 rounded-full bg-evergreen-800 px-5 py-3 text-[15px] font-semibold text-white hover:bg-evergreen-900">
            <Mail aria-hidden className="h-4 w-4" /> Email a correction
          </a>
          <span className="text-[14px] text-label-secondary">
            or write to <span className="font-medium text-label-primary">{siteConfig.email}</span>
          </span>
        </div>
      </DirectoryIntro>

      <div className="mx-auto max-w-[1320px] px-5 pb-24 sm:px-8">
        <section aria-labelledby="how-title" className="rounded-[28px] bg-white p-6 ring-1 ring-separator sm:p-9">
          <h2 id="how-title" className="hp-title text-[28px] sm:text-[34px]">
            How a correction reaches your profile
          </h2>
          <p className="mt-2 max-w-[46rem] text-[15.5px] leading-relaxed text-label-secondary">The evidence process HeyPsych uses for product facts, whoever sends them.</p>
          <div className="mt-8">
            <Pathway steps={STEPS} label="How a correction reaches a product profile" />
          </div>
        </section>

        <section aria-labelledby="independence-title" className="mt-6 grid gap-4 md:grid-cols-2">
          <h2 id="independence-title" className="sr-only">
            What a vendor can and cannot do
          </h2>
          <div className="rounded-[28px] bg-botanical-50 p-6 ring-1 ring-botanical-200 sm:p-8">
            <h3 className="hp-heading text-[24px]">What you can do</h3>
            <ul className="mt-4 space-y-3">
              {CAN.map((c) => (
                <li key={c} className="flex gap-3 text-[15px] leading-snug text-label-primary">
                  <Check aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-evergreen-700" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[28px] bg-terracotta-50 p-6 ring-1 ring-terracotta-100 sm:p-8">
            <h3 className="hp-heading text-[24px]">What no one can buy</h3>
            <ul className="mt-4 space-y-3">
              {CANNOT.map((c) => (
                <li key={c} className="flex gap-3 text-[15px] leading-snug text-label-primary">
                  <X aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-700" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="sponsor-title" className="mt-6 rounded-[28px] bg-ivory p-6 ring-1 ring-ivory-deep sm:p-8">
          <h2 id="sponsor-title" className="hp-heading text-[24px]">
            Sponsorship is separate
          </h2>
          <p className="mt-2 max-w-[52rem] text-[15.5px] leading-relaxed text-label-secondary">
            HeyPsych accepts sponsorship only in spaces marked “Sponsored”, kept apart from our lists, comparisons, search results and Practice Architect. Sponsorship never changes the order of listings, a fit, a review or a recommendation. Reviewers do not know who sponsors, and sponsorship cannot remove a negative review.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-medium">
            <Link href="/about/sponsorship-policy" className="inline-flex items-center gap-1.5 text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              Sponsorship and editorial independence policy <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
            <Link href="/tools/list-your-tool" className="inline-flex items-center gap-1.5 text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              Listing a new product <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
