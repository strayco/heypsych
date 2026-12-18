/**
 * Affordable and free care: established ways to get mental health care for
 * less, or for nothing, each from a HeyPsych record (see ../_lib/affordable.ts).
 * Urgent help first; free lines; lower-cost therapy; insurance, Medicaid and
 * Medicare; work and school; free apps and groups.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { UrgentLine } from "@/components/care/UrgentHelp";
import { loadUrgentLines } from "@/components/care/urgent";
import { CareSection, RouteItem } from "@/components/care/CareSection";
import { CONTAINER } from "@/components/care/tones";
import { OptionRow } from "@/components/patient-tools/OptionRow";
import { siteConfig } from "@/lib/config/site";
import { HotlineRow } from "@/components/care/HotlineRow";
import { GUIDE_HREF, loadAffordable } from "../_lib/affordable";

const url = `${siteConfig.url}/find-support/affordable`;
const title = "Affordable and free mental health care";
const description =
  "Sliding-scale fees, community mental health centers, training clinics, insurance and Medicaid, employee assistance programs, and free lines, apps and groups.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title, description, url, type: "website" },
};

const link = "inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700";
export default async function AffordablePage() {
  const [a, urgent] = await Promise.all([loadAffordable(), loadUrgentLines()]);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "Find care", item: `${siteConfig.url}/find-support` },
        { "@type": "ListItem", position: 3, name: "Affordable and free care", item: url },
      ],
    },
  };

  return (
    <div className="min-h-screen bg-canvas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <div className={`${CONTAINER} pb-20 pt-6 sm:pt-8`}>
        <Breadcrumbs trail={[{ label: "Find care", href: "/find-support" }]} current="Affordable and free care" />
        <h1 className="hp-title mt-5 max-w-[20ch] sm:mt-6">Affordable and free care</h1>
        <p className="hp-lede mt-4 max-w-[44rem]">Ways to get mental health care for less, or for nothing, in the US. Fees and who qualifies differ from place to place, so check with each service.</p>

        <div className="mt-8">
          <UrgentLine lines={urgent} lead="Crisis lines are always free." />
        </div>

        <nav aria-label="On this page" className="mt-8 flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
          {[
            ["free-lines", "Free lines"],
            ["lower-cost", "Lower-cost therapy"],
            ["insurance", "Insurance, Medicaid, Medicare"],
            ["work-school", "Through work or school"],
            ["free-apps", "Free apps and groups"],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} className="inline-flex min-h-[44px] items-center font-medium text-evergreen-700 hover:underline">
              {label}
            </a>
          ))}
        </nav>

        <div className="mt-6">
          {a.lines.length > 0 && (
            <CareSection id="free-lines" title="Free to call or text" intro="Talk to someone, or ask where to find care near you, at no cost.">
              <ul className="divide-y divide-separator border-y border-separator">
                {a.lines.map((l) => (
                  <HotlineRow key={l.id} hotline={l} />
                ))}
              </ul>
            </CareSection>
          )}

          {a.lowCost.length > 0 && (
            <CareSection
              id="lower-cost"
              title="Lower-cost therapy"
              intro={
                <>
                  From HeyPsych&rsquo;s guide,{" "}
                  <Link href={GUIDE_HREF} className="hp-link">
                    {a.guideTitle}
                  </Link>
                  .
                </>
              }
            >
              <ul className="divide-y divide-separator border-y border-separator">
                {a.lowCost.map((r) => (
                  <RouteItem key={r.id} title={r.title} line={r.line} link={r.link} />
                ))}
              </ul>
            </CareSection>
          )}

          <CareSection id="insurance" title="Insurance, Medicaid and Medicare" intro={a.insurance.line ?? undefined}>
            <ul className="divide-y divide-separator border-y border-separator">
              {a.insurance.checklist.map((item) => (
                <li key={item} className="py-3.5 text-[16px] leading-relaxed text-label-primary">
                  {item}
                </li>
              ))}
            </ul>
            {a.insurance.picks.length > 0 && (
              <>
                <h3 className="hp-subheading mt-8">Online care that bills insurance</h3>
                <ul role="list" className="mt-1 divide-y divide-separator border-b border-separator">
                  {a.insurance.picks.map((app) => (
                    <li key={app.slug}>
                      <OptionRow app={app} headingLevel={4} />
                    </li>
                  ))}
                </ul>
                <Link href={a.insurance.href} className={`${link} mt-3`}>
                  All {a.insurance.total} that take insurance <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </>
            )}
          </CareSection>

          <CareSection id="work-school" title="Through work or school">
            <ul className="divide-y divide-separator border-y border-separator">
              {a.workSchool.map((r) => (
                <RouteItem key={r.id} title={r.title} line={r.line} link={r.link} />
              ))}
            </ul>
          </CareSection>

          <CareSection id="free-apps" title="Free apps and groups" intro="Apps you can use for free, and peer groups that cost nothing to join.">
            {a.freeApps.picks.length > 0 && (
              <ul role="list" className="divide-y divide-separator border-y border-separator">
                {a.freeApps.picks.map((app) => (
                  <li key={app.slug}>
                    <OptionRow app={app} />
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-x-6">
              <Link href={a.freeApps.href} className={link}>
                All {a.freeApps.total} free or free to start <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
              {a.freeGroups > 0 && (
                <Link href="/resources/support-community/organizations-communities" className={link}>
                  Groups and communities <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              )}
            </div>
          </CareSection>
        </div>

        <p className="mt-6 max-w-3xl border-t border-separator pt-6 text-[13px] leading-relaxed text-label-tertiary">
          Educational information, not a diagnosis or a recommendation. HeyPsych does not check eligibility or coverage for you; ask each service what you would pay.
        </p>
      </div>
    </div>
  );
}
