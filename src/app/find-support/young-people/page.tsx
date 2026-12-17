/**
 * Help for a child or teen: lines young people (and parents) can reach now,
 * who to talk to first, online care that is built for children, teens and
 * families, and groups for parents and young people. Every entry comes from
 * a record (see ../_lib/young-people.ts).
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { UrgentLine } from "@/components/care/UrgentHelp";
import { loadUrgentLines } from "@/components/care/urgent";
import { CareSection, RouteItem } from "@/components/care/CareSection";
import { HotlineRow } from "@/components/care/HotlineRow";
import { CONTAINER } from "@/components/care/tones";
import { OptionRow } from "@/components/patient-tools/OptionRow";
import { siteConfig } from "@/lib/config/site";
import { loadYoungPeople } from "../_lib/young-people";

const url = `${siteConfig.url}/find-support/young-people`;
const title = "Mental health help for a child or teen";
const description = "Lines young people and parents can call or text, who to talk to first, online care for children, teens and families, and groups for parents.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title, description, url, type: "website" },
};

const link = "inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700";

export default async function YoungPeoplePage() {
  const [y, urgent] = await Promise.all([loadYoungPeople(), loadUrgentLines()]);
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
        { "@type": "ListItem", position: 3, name: "Help for a child or teen", item: url },
      ],
    },
  };

  return (
    <div className="min-h-screen bg-canvas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <div className={`${CONTAINER} pb-20 pt-6 sm:pt-8`}>
        <Breadcrumbs trail={[{ label: "Find care", href: "/find-support" }]} current="Help for a child or teen" />
        <h1 className="hp-title mt-5 max-w-[20ch] sm:mt-6">Help for a child or teen</h1>
        <p className="hp-lede mt-4 max-w-[44rem]">For parents and carers, and for young people looking for help themselves. For children, care often involves family participation.</p>

        <div className="mt-8">
          <UrgentLine lines={urgent} lead="If a young person may be in danger, get help now." />
        </div>

        <div className="mt-6">
          {y.lines.length > 0 && (
            <CareSection id="lines" title="Lines for young people" intro={`${y.lines.every((h) => h.labels.free) ? "Free lines" : "Lines"} young people can call or text themselves. Some also talk with parents.`}>
              <ul className="divide-y divide-separator border-y border-separator">
                {y.lines.map((h) => (
                  <HotlineRow key={h.id} hotline={h} />
                ))}
              </ul>
            </CareSection>
          )}

          <CareSection id="first" title="Who to talk to first">
            <ul className="divide-y divide-separator border-y border-separator">
              <RouteItem title="Their pediatrician or family doctor" line={y.doctor} />
              <RouteItem
                title="A child and adolescent psychiatrist"
                line="Psychiatrists who list child and adolescent psychiatry in the national provider registry. Confirm with the practice that they see children, and ask about insurance and waiting times."
                link={{ label: "Search psychiatrists", href: "/psychiatrists?specialty=child_adolescent" }}
              />
              <RouteItem title="Their school" line="Ask the school's counselor or psychologist; some schools also offer online care to their students." />
            </ul>
          </CareSection>

          {y.services.length > 0 && (
            <CareSection id="online" title="Online care for children, teens and families" intro="Services whose records say they are for young people or families. Check the ages and states each one serves.">
              <ul role="list" className="divide-y divide-separator border-y border-separator">
                {y.services.map((app) => (
                  <li key={app.slug}>
                    <OptionRow app={app} />
                  </li>
                ))}
              </ul>
              <Link href="/tools/online-therapy" className={`${link} mt-3`}>
                All online therapy <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </CareSection>
          )}

          {y.groups.length > 0 && (
            <CareSection id="groups" title="Groups for parents and young people">
              <ul className="divide-y divide-separator border-y border-separator">
                {y.groups.map((g) => (
                  <li key={g.id ?? g.name} className="py-4">
                    <h3 className="hp-subheading">{g.name}</h3>
                    <p className="mt-1 max-w-[46rem] text-[16px] leading-relaxed text-label-secondary">
                      {g.description}
                      {g.cost?.includes("free") ? " Free." : ""}
                    </p>
                    {g.url && (
                      <a href={g.url} target="_blank" rel="noopener noreferrer" className={`${link} mt-1`}>
                        Website <ArrowUpRight aria-hidden className="h-4 w-4" />
                        <span className="sr-only"> of {g.name} (opens in a new tab)</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </CareSection>
          )}
        </div>

        <p className="mt-6 max-w-3xl border-t border-separator pt-6 text-[13px] leading-relaxed text-label-tertiary">
          Educational information, not a diagnosis or a recommendation. HeyPsych does not check which services see a particular child; ask each one about ages, availability and cost.
        </p>
      </div>
    </div>
  );
}
