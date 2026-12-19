/**
 * Everything on a product's profile beyond the five answers, as chapters a
 * person opens on request (`GuideChapters`: beside the page on desktop, from
 * the bottom on phones, always in the HTML for search and find-in-page).
 *
 *   The product: plans and add-ons, specifications, integrations, security
 *   and privacy.
 *   Judging it: alternatives, evidence and reviews (an approved Consensus
 *   Score only), sources and method.
 *   Background: the record's description, the company, common questions.
 *
 * Server-rendered from the same record and model as the rest of the page;
 * the plan list is the same island as the cost answer, at the same headcount.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { GuideChapter } from "@/components/guide/GuideChapters";
import { readingMinutes } from "@/components/guide/guide-text";
import type { ClinicianToolV4 } from "@/lib/schemas/clinician-tool-v4";
import type { ClinicianToolExperience } from "@/domains/tools/clinician-experience/model";
import { provenanceLabel } from "@/domains/tools/clinician-experience/model";
import type { SpecializedRecommendation } from "@/lib/tools/alternatives";
import type { PublicConsensus } from "@/domains/consensus/public";
import { ConsensusScore } from "@/components/tools/clinician/consensus/ConsensusScore";
import { TrackedOutboundLink } from "@/components/tools/clinician/TrackedOutboundLink";
import { PlanList } from "./ClinicianToolIslands";
import { day, type AlternativeLink } from "./ClinicianToolExperience";
import { planRows } from "./plans";

const QUIET =
  "inline-flex min-h-[44px] items-center gap-1.5 px-1 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 transition-colors hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

const STATE_TEXT = { yes: "Yes", no: "No", unknown: "Not stated", na: "Does not apply" } as const;

/** Short names for the security teaser: what the record says yes to, and what it says no to. */
const SECURITY_SHORT: Record<string, string> = { hipaa: "HIPAA support", baa: "a BAA", soc2: "SOC 2", hitrust: "HITRUST" };
const SECURITY_NO: Record<string, string> = { hipaa: "HIPAA support", baa: "BAA", soc2: "SOC 2", hitrust: "HITRUST" };

/**
 * The security chapter's teaser says what the panel says, never the checklist
 * itself ("BAA, HIPAA, SOC 2 and HITRUST" read as certifications the panel
 * calls "Not stated"): the yeses; else the noes ("No HIPAA support or BAA");
 * else "Does not apply" (a malpractice insurer) or "Nothing stated".
 */
function securityTeaser(items: { id: string; label: string; state: keyof typeof STATE_TEXT }[]): string | null {
  const yes = items.filter((c) => c.state === "yes").map((c) => SECURITY_SHORT[c.id] ?? c.label);
  if (yes.length) return names(yes, 4);
  const no = items.filter((c) => c.state === "no").map((c) => SECURITY_NO[c.id] ?? c.label);
  if (no.length) return `No ${no.length === 1 ? no[0] : `${no.slice(0, -1).join(", ")} or ${no[no.length - 1]}`}`;
  return items.length && items.every((c) => c.state === "na") ? "Does not apply" : "Nothing stated";
}

/** Longest teaser the chapter index shows whole on a phone (it clamps to one line). */
const TEASER_MAX = 40;

/** "A, B and more": as many names as fit a teaser whole, never ending in an ellipsis; null when none fits. */
function names(list: string[], max = 2): string | null {
  const said = (n: number) => (n === list.length ? (n === 1 ? list[0] : `${list.slice(0, n - 1).join(", ")} and ${list[n - 1]}`) : `${list.slice(0, n).join(", ")} and more`);
  for (let n = Math.min(max, list.length); n >= 1; n--) if (said(n).length <= TEASER_MAX) return said(n);
  return null;
}

function Prose({ children }: { children: React.ReactNode }) {
  return <div className="max-w-3xl space-y-4 text-[16px] leading-relaxed text-label-secondary">{children}</div>;
}

function H3({ children }: { children: React.ReactNode }) {
  return <h4 className="hp-subheading">{children}</h4>;
}

export function buildProfileChapters({
  tool,
  x,
  slug,
  maxProviders,
  alternatives,
  recommendations,
  recommendationHref,
  comparisons,
  compareHref,
  consensus,
  lastReviewed,
}: {
  tool: ClinicianToolV4;
  x: ClinicianToolExperience;
  slug: string;
  maxProviders: number;
  alternatives: AlternativeLink[];
  recommendations: SpecializedRecommendation[];
  recommendationHref: (slug: string, primaryCategory: string) => string;
  comparisons: { slug: string; label: string }[];
  compareHref: string | null;
  consensus: PublicConsensus | null;
  lastReviewed: string | null;
}): GuideChapter[] {
  const chapters: GuideChapter[] = [];
  const p = x.pricing;

  // The product ---------------------------------------------------------------
  const plans = planRows(p);
  chapters.push({
    id: "plans",
    title: "Plans and add-ons",
    teaser: names(plans.map((o) => o.name), 3) ?? (plans.length > 1 ? "Every plan, add-on and fee" : "How it’s priced"),
    group: "The product",
    minutes: 2,
    content: (
      <div className="space-y-8">
        <PlanList pricing={p} maxProviders={maxProviders} />
        {p.addOns.length > 0 && (
          <div>
            <H3>Add-ons</H3>
            <ul className="mt-2 space-y-2.5">
              {p.addOns.map((a) => (
                <li key={a.id} className="text-[15px] leading-snug">
                  <span className="font-medium text-label-primary">{a.label}</span>
                  {a.price && <span className="text-label-secondary"> · {a.price}</span>}
                  {a.description && <span className="mt-0.5 block text-[14px] text-label-secondary">{a.description}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {p.fees.length > 0 && (
          <div>
            <H3>Fees</H3>
            <dl className="mt-2 space-y-2">
              {p.fees.map((f) => (
                <div key={f.label} className="text-[15px] leading-snug">
                  <dt className="font-medium text-label-primary">{f.label}</dt>
                  <dd className="text-label-secondary">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {p.notes && <p className="text-[15px] leading-relaxed text-label-secondary">{p.notes}</p>}
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-label-tertiary">
          <span>Not in these figures: add-ons, card and claim fees, taxes and discounts.</span>
          {p.trialDays > 0 && <span>{p.trialDays}-day free trial.</span>}
          <span>{p.lastVerified ? `Prices checked ${day(p.lastVerified)}.` : "Prices not yet checked by HeyPsych."}</span>
          {p.url && (
            <TrackedOutboundLink href={p.url} rel="noopener noreferrer" productSlug={slug} kind="pricing" className="inline-flex min-h-[44px] items-center font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
              Vendor pricing <span aria-hidden="true">&nbsp;↗</span>
            </TrackedOutboundLink>
          )}
        </p>
      </div>
    ),
  });

  const audience = [
    { label: "Roles", items: x.audience.roles },
    { label: "Settings", items: x.audience.settings },
    { label: "Practice size", items: x.audience.sizes },
  ].filter((r) => r.items.length > 0);
  if (x.capabilities.length > 0 || audience.length > 0 || (x.fit.length > 0 && x.bestFor.length > 0)) {
    chapters.push({
      id: "specifications",
      title: "Specifications",
      teaser: x.capabilities.length > 0 ? "Features the vendor lists" : "Who uses it",
      group: "The product",
      minutes: 1,
      content: (
        <div className="space-y-8">
          {x.capabilities.length > 0 && (
            <div>
              <H3>Features the vendor lists</H3>
              <dl className="mt-3 grid max-w-3xl gap-x-8 gap-y-5 sm:grid-cols-2">
                {x.capabilities.map((g) => (
                  <div key={g.id}>
                    <dt className="text-[15px] font-semibold text-label-primary">{g.label}</dt>
                    <dd className="mt-1 text-[15px] leading-relaxed text-label-secondary">{g.items.join(", ")}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {audience.length > 0 && (
            <div>
              <H3>Who uses it</H3>
              <dl className="mt-3 max-w-3xl space-y-4">
                {audience.map((row) => (
                  <div key={row.label}>
                    <dt className="text-[15px] font-semibold text-label-primary">{row.label}</dt>
                    <dd className="mt-1 text-[15px] leading-relaxed text-label-secondary">{row.items.join(", ")}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {/* With HeyPsych's own notes on the page, the record's longer list of who it suits lives here. */}
          {x.fit.length > 0 && x.bestFor.length > 0 && (
            <div>
              <H3>Who its record says it suits</H3>
              <ul className="mt-3 max-w-3xl space-y-2">
                {x.bestFor.map((b) => (
                  <li key={b} className="flex gap-3 text-[15px] leading-relaxed text-label-secondary">
                    <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-botanical-500" />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[13.5px] text-label-tertiary">As the vendor states them, from HeyPsych’s record.</p>
        </div>
      ),
    });
  }

  if (x.integrations.length > 0) {
    chapters.push({
      id: "integrations",
      title: "Integrations",
      teaser: names(x.integrations.map((i) => i.name)),
      group: "The product",
      minutes: 1,
      content: (
        <div>
          <ul className="max-w-3xl divide-y divide-[var(--color-separator)] border-y border-separator">
            {x.integrations.map((i) => (
              <li key={i.name} className="py-3 text-[15px] leading-snug">
                <span className="font-medium text-label-primary">{i.name}</span>
                {i.type && <span className="text-label-tertiary"> · {i.type === "native" ? "built in" : i.type === "api" ? "through its API" : i.type}</span>}
                {i.notes && <span className="mt-0.5 block text-[14.5px] text-label-secondary">{i.notes}</span>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13.5px] text-label-tertiary">As the vendor states them. Confirm an integration does what you need before relying on it.</p>
        </div>
      ),
    });
  }

  const sourced = x.compliance.filter((c) => c.source);
  chapters.push({
    id: "security",
    title: "Security and privacy",
    teaser: securityTeaser(x.compliance),
    group: "The product",
    minutes: 1,
    content: (
      <div className="space-y-6">
        <dl className="max-w-3xl divide-y divide-[var(--color-separator)] border-y border-separator">
          {x.compliance.map((c) => (
            <div key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 text-[15px]">
              <dt className="text-label-secondary">{c.label}</dt>
              <dd className="text-right text-label-primary">
                <span className="font-medium">{STATE_TEXT[c.state]}</span>
                {c.detail ? ` (${c.detail})` : ""}
                {c.source && (
                  <a href={c.source.url} target="_blank" rel="noopener noreferrer" className="hp-link ml-2 text-[14px]">
                    {provenanceLabel(c.source.status)}
                    {c.source.date ? ` ${day(c.source.date)}` : ""} <span aria-hidden="true">↗</span>
                  </a>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {tool.compliance?.notes && <p className="max-w-3xl text-[15px] leading-relaxed text-label-secondary">{tool.compliance.notes}</p>}
        {x.epcs && (
          <div className="max-w-3xl">
            <H3>{x.epcs.headline}</H3>
            <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">{x.epcs.detail}</p>
          </div>
        )}
        <p className="max-w-3xl text-[13.5px] leading-relaxed text-label-tertiary">
          “Not stated” means the record has no answer either way.{" "}
          {sourced.length === 0 ? "None of these claims has a source on file yet; they are the vendor’s." : "Claims without a source are the vendor’s."} A signed business associate agreement is one requirement of HIPAA, not compliance on its own.
        </p>
      </div>
    ),
  });

  // Judging it ----------------------------------------------------------------
  if (recommendations.length > 0 || alternatives.length > 0) {
    chapters.push({
      id: "alternatives",
      title: "Alternatives",
      teaser: names([...recommendations.map((r) => r.tool.name), ...alternatives.map((a) => a.name)]),
      group: "Judging it",
      minutes: 2,
      content: (
        <div>
          <ul className="overflow-hidden rounded-[20px] bg-white ring-1 ring-separator">
            {recommendations.map((rec) => (
              <li key={rec.segment} className="border-t border-separator first:border-t-0">
                <Link href={recommendationHref(rec.tool.slug, rec.tool.primary_category)} className="group flex min-h-[64px] items-start gap-4 px-4 py-4 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold text-label-primary group-hover:text-evergreen-800">{rec.tool.name}</span>
                    <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary">
                      <span className="font-medium text-label-primary">{rec.label.replace(/^Best /, "").replace(/^for /, "For ")}.</span> {rec.reason}
                    </span>
                  </span>
                  <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                </Link>
              </li>
            ))}
            {alternatives.map((alt) => (
              <li key={alt.slug} className="border-t border-separator first:border-t-0">
                <Link href={alt.href} className="group flex min-h-[64px] items-start gap-4 px-4 py-4 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold text-label-primary group-hover:text-evergreen-800">{alt.name}</span>
                    {alt.oneLiner && <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary">{alt.oneLiner}</span>}
                    <span className="mt-1 block text-[14px] font-medium text-label-primary sm:hidden">{alt.price ?? "Price not published"}</span>
                  </span>
                  <span className="hidden shrink-0 pt-0.5 text-right text-[14px] font-medium text-label-primary sm:block">{alt.price ?? "Price not published"}</span>
                  <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
            {compareHref && (
              <Link href={compareHref} className={QUIET}>
                Compare {x.name} with the first two <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            )}
            <Link href={`/tools/alternatives/${slug}`} className={QUIET}>
              All {x.name} alternatives
            </Link>
          </div>
          {comparisons.length > 0 && (
            <div className="mt-6">
              <H3>Written head-to-heads</H3>
              <ul className="mt-1 flex flex-wrap gap-x-6">
                {comparisons.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/tools/compare/${c.slug}`} prefetch={false} className="inline-flex min-h-[44px] items-center text-[15px] text-label-secondary hover:text-label-primary hover:underline hover:underline-offset-4">
                      {c.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-4 text-[13.5px] leading-relaxed text-label-tertiary">Alternatives are products in the same kind of software, ordered by how closely they match this one. No vendor pays to appear here.</p>
        </div>
      ),
    });
  }

  if (consensus) {
    chapters.push({
      id: "evidence",
      title: "Evidence and reviews",
      teaser: "HeyPsych Consensus Score",
      group: "Judging it",
      minutes: 1,
      content: <ConsensusScore consensus={consensus} name={x.name} headingLevel="h3" />,
    });
  }

  chapters.push({
    id: "sources",
    title: "Sources and method",
    teaser: "Where every fact comes from",
    group: "Judging it",
    minutes: 1,
    content: (
      <ul className="max-w-3xl space-y-2.5 text-[15px] leading-relaxed text-label-secondary">
        {lastReviewed && <li>HeyPsych last reviewed this record on {lastReviewed}.</li>}
        <li>
          Prices: {p.lastVerified ? `the vendor’s pricing page, checked ${day(p.lastVerified)}` : "the vendor’s published prices, not yet checked by HeyPsych"}
          {p.url && (
            <>
              {" "}
              (
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="hp-link">
                source <span aria-hidden="true">↗</span>
              </a>
              )
            </>
          )}
          . Every figure on this page is HeyPsych’s cost engine applied to those prices, the same engine Practice Architect uses.
        </li>
        {sourced.map((c) => (
          <li key={c.id}>
            {c.label}: {provenanceLabel(c.source!.status).toLowerCase()}
            {c.source!.date ? `, ${day(c.source!.date)}` : ""} (
            <a href={c.source!.url} target="_blank" rel="noopener noreferrer" className="hp-link">
              source <span aria-hidden="true">↗</span>
            </a>
            ).
          </li>
        ))}
        <li>Who it suits: HeyPsych’s notes. Capabilities, integrations and compliance without a source: as the vendor states them.</li>
        <li>
          No vendor pays to appear on HeyPsych or to change its order.{" "}
          <Link href="/about/review-methodology" className="hp-link">
            How we review
          </Link>
          .
        </li>
        <li>
          Something wrong or out of date?{" "}
          <Link href="/tools/claim" className="hp-link">
            Send a correction with a public source
          </Link>
          .
        </li>
      </ul>
    ),
  });

  // Background ----------------------------------------------------------------
  const about = tool.long_description || tool.short_description;
  if (about) {
    chapters.push({
      id: "about",
      title: `About ${tool.name}`,
      teaser: "The record’s description",
      group: "Background",
      minutes: readingMinutes(about),
      content: (
        <Prose>
          {about.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </Prose>
      ),
    });
  }

  const company = tool.company;
  const companyRows = company
    ? [
        { label: "Founded", value: company.founded_year ? String(company.founded_year) : null },
        { label: "Headquarters", value: company.headquarters ?? null },
        { label: "Employees", value: company.employee_count ?? null },
        { label: "Funding", value: [company.funding_total, company.funding_stage].filter(Boolean).join(" · ") || null },
        { label: "Customers", value: company.customer_count ?? null },
        { label: "Investors", value: company.notable_investors?.join(", ") || null },
      ].filter((r): r is { label: string; value: string } => Boolean(r.value))
    : [];
  if (companyRows.length > 0) {
    chapters.push({
      id: "company",
      title: tool.company_name ? `The company: ${tool.company_name}` : "The company",
      teaser: companyRows[0] ? `${companyRows[0].label} ${companyRows[0].value}` : null,
      group: "Background",
      minutes: 1,
      content: (
        <dl className="divide-y divide-[var(--color-separator)] border-y border-separator">
          {companyRows.map((r) => (
            <div key={r.label} className="flex justify-between gap-6 py-3 text-[15px]">
              <dt className="text-label-secondary">{r.label}</dt>
              <dd className="text-right text-label-primary">{r.value}</dd>
            </div>
          ))}
        </dl>
      ),
    });
  }

  const faqs = tool.seo?.faqs ?? [];
  if (faqs.length > 0) {
    chapters.push({
      id: "questions",
      title: "Questions clinicians ask",
      teaser: null,
      group: "Background",
      minutes: readingMinutes(faqs.map((f) => `${f.q} ${f.a}`).join(" ")),
      content: (
        <dl className="max-w-3xl space-y-6">
          {faqs.map((faq) => (
            <div key={faq.q}>
              <dt className="text-[17px] font-medium text-label-primary">{faq.q}</dt>
              <dd className="mt-1.5 text-[16px] leading-relaxed text-label-secondary">{faq.a}</dd>
            </div>
          ))}
        </dl>
      ),
    });
  }

  return chapters;
}
