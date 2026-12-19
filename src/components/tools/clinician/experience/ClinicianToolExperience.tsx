/**
 * A practice product's profile: five questions answered first, then
 * everything else on request.
 *
 *   1. Who it suits: HeyPsych's notes on the practices it suits, with the
 *      record's "less suited to" beside them.
 *   2. What it covers: each domain of the work, the needs its record lists,
 *      and what qualifies each claim beside it.
 *   3. What it would cost: the cost engine at the practice's headcount (the
 *      one contextual panel; it stays in view on wide screens).
 *   4. What to weigh: the compliance and price claims, each with what
 *      qualifies it.
 *   5. How it fits your system: what it connects with, what it could
 *      replace, and Practice Architect with this product placed in the
 *      practice.
 *
 * Plans and add-ons, specifications, integrations, security and privacy,
 * alternatives, sources and method, and the long-form description are
 * chapters that open on request (`GuideChapters`). Each fact appears once.
 * Compliance and capability claims are the vendor's unless a source says
 * otherwise; EPCS always reads "requires verification"; a BAA is described
 * exactly as the record states it.
 */

import Link from "next/link";
import { ArrowRight, CreditCard, DoorOpen, Heart, Layers } from "lucide-react";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { GuideChapters, type GuideChapter } from "@/components/guide/GuideChapters";
import type { ClinicianToolExperience as Model } from "@/domains/tools/clinician-experience/model";
import { provenanceLabel } from "@/domains/tools/clinician-experience/model";
import { formatCents } from "@/domains/tools/clinician-experience/format";
import { PRACTICE_LABELS } from "@/domains/tools/clinician-hub/model";
import { coverageByDomain, type ProfileCoverage } from "@/domains/landscape/profile";
import type { Outbound } from "@/lib/commercial/outbound";
import { TrackedOutboundLink } from "@/components/tools/clinician/TrackedOutboundLink";
import { CostAnswer } from "./ClinicianToolIslands";

const CONTAINER = "mx-auto max-w-[1320px] px-4 sm:px-8";
const BUTTON = {
  primary:
    "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-evergreen-800 px-6 py-3 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
  secondary:
    "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-[15.5px] font-medium text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
  quiet:
    "inline-flex min-h-[44px] items-center gap-1.5 px-1 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 transition-colors hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
} as const;

/** The domains of the work, marked as /practice and Practice Architect mark them. */
const DOMAIN_ICON: Record<string, React.ComponentType<{ className?: string; "aria-hidden"?: boolean; strokeWidth?: number }>> = {
  access: DoorOpen,
  care: Heart,
  paid: CreditCard,
  run: Layers,
};

/** One of the five answers. On wide screens they fill the main column, beside the cost panel. */
function Answer({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="min-w-0 scroll-mt-24 border-t border-separator py-10 sm:py-12 lg:col-start-1">
      <h2 id={`${id}-title`} className="hp-heading">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export interface AlternativeLink {
  slug: string;
  name: string;
  href: string;
  oneLiner: string | null;
  price: string | null;
}

/** A need the product covers, and the specialist products a practice would otherwise buy for it. */
export interface Replaces {
  id: string;
  title: string;
  instead: { name: string; href: string }[];
}

const STATE_TEXT = { yes: "Yes", no: "No", unknown: "Not stated", na: "Does not apply" } as const;

/** What a record says about a business associate agreement, as a claim. */
const BAA_CLAIM = {
  yes: "Signs a business associate agreement",
  no: "Does not sign a business associate agreement",
  unknown: "Business associate agreement not stated",
  na: "A business associate agreement does not apply",
} as const;

/** "15 September 2026" from a record's ISO date. */
export function day(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function soft(s: string): string {
  return s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s;
}

/** A claim and what qualifies it, side by side on wide screens. */
function Weigh({ claim, children }: { claim: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5 py-4 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:gap-6">
      <dt className="text-[16px] font-semibold leading-snug text-label-primary">{claim}</dt>
      <dd className="text-[15.5px] leading-relaxed text-label-secondary">{children}</dd>
    </div>
  );
}

function Source({ source }: { source: { url: string; date: string | null; status: string | null } }) {
  return (
    <a href={source.url} target="_blank" rel="noopener noreferrer" className="hp-link">
      {provenanceLabel(source.status)}
      {source.date ? ` ${day(source.date)}` : ""} <span aria-hidden="true">↗</span>
    </a>
  );
}

export function ClinicianToolExperience({
  tool: x,
  slug,
  category,
  categorySlug,
  visit,
  chapters,
  coverage = null,
  isPlatform = false,
  replaces = [],
  architectHref,
  compareHref,
  maxProviders,
}: {
  tool: Model;
  slug: string;
  category: { label: string; href: string };
  categorySlug: string;
  /** Where "Visit" goes, resolved server-side (partner links carry a disclosure). */
  visit: Outbound | null;
  /** Everything beyond the five answers, opened on request. */
  chapters: GuideChapter[];
  /** Every need in the atlas, with what this product's record says about it. */
  coverage?: ProfileCoverage | null;
  /** Runs most of a practice, by the atlas's rule. */
  isPlatform?: boolean;
  replaces?: Replaces[];
  /** Practice Architect with this product placed in the practice. */
  architectHref: string;
  /** This product beside its closest alternatives. */
  compareHref: string | null;
  maxProviders: number;
}) {
  const baa = x.compliance.find((c) => c.id === "baa");
  const attestations = x.compliance.filter((c) => c.id !== "baa");
  const { minCents } = x.pricing.range;
  const priceFact = x.pricing.unit ? (minCents !== null && minCents > 0 ? `From ${formatCents(minCents)} ${x.pricing.unit}` : `${x.pricing.headline} ${x.pricing.unit}`) : x.pricing.headline;
  const domains = coverage ? coverageByDomain(coverage) : [];
  // A platform's gaps say what a practice would still need; a single-purpose product's are simply everything else.
  const shownDomains = domains.filter((d) => d.covered.length > 0 || (isPlatform && d.notListed.length > 0));
  const coveredCount = domains.reduce((t, d) => t + d.covered.length, 0);
  const integrations = x.integrations.slice(0, 6);

  return (
    <div>
      {/* The opening and the five answers share one grid, so on wide screens the cost panel sits beside the title and stays in view. */}
      <div className={`${CONTAINER} grid lg:grid-cols-[minmax(0,1fr)_minmax(0,22.5rem)] lg:gap-x-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:gap-x-16`}>
      {/* Opening ------------------------------------------------------------ */}
      <header className="min-w-0 pb-10 pt-8 sm:pb-12 sm:pt-12 lg:col-start-1">
        <Breadcrumbs trail={[{ label: "Practice", href: "/practice" }, { label: "All practice software", href: "/tools/for-clinicians" }, { label: category.label, href: category.href }]} />
        {x.company && x.company !== x.name && <p className="mt-7 text-[15px] font-medium text-label-secondary">{x.company}</p>}
        <h1 className={`hp-title ${x.company && x.company !== x.name ? "mt-3" : "mt-7"}`}>{x.name}</h1>
        {x.oneLiner && <p className="hp-lede mt-4 max-w-[46rem]">{x.oneLiner}</p>}
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[15px] text-label-secondary">
          <li>{category.label}</li>
          <li className="hp-figures font-medium text-label-primary">{priceFact}</li>
          {x.pricing.freeTier ? <li>Free plan</li> : x.pricing.trialDays > 0 ? <li>{x.pricing.trialDays}-day free trial</li> : null}
          {baa && baa.state !== "na" && <li>{baa.state === "yes" ? (baa.source ? "Signs a BAA" : "Signs a BAA (vendor-stated)") : baa.state === "no" ? "No BAA" : "BAA not stated"}</li>}
        </ul>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link href={architectHref} className={BUTTON.primary}>
            See how this fits my practice <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
          {compareHref && (
            <Link href={compareHref} className={BUTTON.secondary}>
              Compare with alternatives
            </Link>
          )}
          {visit && (
            <TrackedOutboundLink href={visit.href} rel={visit.rel} productSlug={slug} kind="visit" partner={visit.partner} className={BUTTON.quiet}>
              Visit {x.name} <span aria-hidden="true">↗</span>
            </TrackedOutboundLink>
          )}
        </div>
        {visit?.partner && <p className="mt-3 text-[13px] text-label-tertiary">Partner link: we may earn a commission if you sign up. It doesn’t affect what we list or in what order.</p>}
      </header>

        {/* 1. Who it suits */}
        <Answer id="fit" title="Who it suits">
          <div className={`grid gap-8 ${x.notFor.length > 0 ? "md:grid-cols-2 md:gap-10" : ""}`}>
            <div className="min-w-0">
              {x.fit.length > 0 ? (
                <ul className="space-y-5">
                  {x.fit.map((f) => (
                    <li key={f.id}>
                      <p className="hp-subheading">{PRACTICE_LABELS[f.id] ?? f.label.replace(/^Best for /, "")}</p>
                      <p className="mt-1 text-[16px] leading-relaxed text-label-primary">{f.note}</p>
                    </li>
                  ))}
                </ul>
              ) : x.bestFor.length > 0 ? (
                <ul className="space-y-2.5">
                  {x.bestFor.map((b) => (
                    <li key={b} className="flex gap-3 text-[16px] leading-relaxed text-label-primary">
                      <span aria-hidden className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-botanical-500" />
                      {b}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[16px] leading-relaxed text-label-secondary">HeyPsych hasn’t placed it by kind of practice yet.</p>
              )}
              {(x.fit.length > 0 || x.bestFor.length > 0) && <p className="mt-4 text-[13.5px] text-label-tertiary">{x.fit.length > 0 ? "HeyPsych’s notes, from the record." : "From the product’s record."}</p>}
            </div>
            {x.notFor.length > 0 && (
              <div className="min-w-0 md:border-l md:border-separator md:pl-10">
                <h3 className="hp-subheading">Less suited to</h3>
                <ul className="mt-3 space-y-2.5">
                  {x.notFor.map((b) => (
                    <li key={b} className="flex gap-3 text-[15.5px] leading-relaxed text-label-primary">
                      <span aria-hidden className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-caution-500" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Answer>

        {/* 2. What it covers */}
        {shownDomains.length > 0 && (
          <Answer id="covers" title="What it covers">
            <p className="max-w-[44rem] text-[17px] leading-relaxed text-label-primary">
              {isPlatform ? `${x.name} runs most of a practice in one system.` : `${x.name} does ${coveredCount === 1 ? "one part" : "part"} of the work of a practice; the rest runs on other tools.`}
            </p>
            <div className="mt-6 divide-y divide-[var(--color-separator)] border-y border-separator">
              {shownDomains.map((d) => {
                const Icon = DOMAIN_ICON[d.id] ?? Layers;
                return (
                  <div key={d.id} className="grid gap-3 py-5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:gap-6">
                    <h3 data-heading="sans" className="flex items-center gap-3 self-start font-sans text-[15.5px] font-semibold leading-snug text-label-primary">
                      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDFBF7] text-evergreen-800 shadow-[0_4px_12px_rgba(74,67,54,0.09),0_1px_2px_rgba(74,67,54,0.07)] ring-1 ring-black/[0.05]">
                        <Icon aria-hidden className="h-[18px] w-[18px]" strokeWidth={1.6} />
                      </span>
                      {d.title}
                    </h3>
                    <div className="min-w-0 sm:pt-2">
                      {d.covered.length > 0 ? (
                        <ul className="space-y-1">
                          {d.covered.map((c) => (
                            <li key={c.id} className="text-[16px] leading-snug text-label-primary">
                              <Link href={c.href} prefetch={false} className="inline-block py-[3px] font-semibold underline decoration-transparent underline-offset-4 hover:decoration-separator-opaque">
                                {c.title}
                              </Link>
                              {c.status && <span className="text-label-secondary">, {c.status}</span>}
                              {c.qualifier && <span className="text-[15px] text-label-secondary"> ({c.qualifier})</span>}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[15.5px] text-label-secondary">Nothing in its record.</p>
                      )}
                      {isPlatform && d.notListed.length > 0 && (
                        <p className="mt-2 text-[14.5px] leading-snug text-label-tertiary">
                          Not in our records:{" "}
                          {d.notListed.map((n, i) => (
                            <span key={n.id}>
                              {i > 0 && ", "}
                              <Link href={n.href} prefetch={false} className="inline-block py-[3px] underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
                                {i === 0 ? n.title : soft(n.title)}
                              </Link>
                            </span>
                          ))}
                          .
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[13.5px] leading-relaxed text-label-tertiary">From the capabilities in HeyPsych’s record, as the vendor states them. “Not in our records” is not the same as no. Each workflow opens in the technology landscape.</p>
          </Answer>
        )}

        {/* 3. What it would cost: the one contextual panel */}
        <aside aria-labelledby="cost-title" className="min-w-0 pb-10 lg:col-start-2 lg:row-span-5 lg:row-start-1 lg:pb-12 lg:pt-12">
          <div id="cost" className="scroll-mt-24 rounded-2xl border border-separator bg-white px-5 py-6 shadow-[0_12px_32px_rgba(74,67,54,0.07)] sm:px-6 lg:sticky lg:top-24">
            <CostAnswer pricing={x.pricing} maxProviders={maxProviders} slug={slug} />
          </div>
        </aside>

        {/* 4. What to weigh */}
        <Answer id="weigh" title="What to weigh">
          <dl className="divide-y divide-[var(--color-separator)] border-y border-separator">
            {baa && baa.state !== "na" && (
              <Weigh claim={BAA_CLAIM[baa.state]}>
                {baa.source ? (
                  <>
                    <Source source={baa.source} />.{" "}
                  </>
                ) : baa.state === "yes" ? (
                  "The vendor states it; there is no source on file. "
                ) : baa.state === "unknown" ? (
                  "The record has no answer either way. "
                ) : null}
                {baa.state === "no" ? "Client health information should not go into it." : "Ask which plans include it. A signed agreement is one requirement of HIPAA, not compliance on its own."}
              </Weigh>
            )}
            {/* An insurer or directory has nothing to attest; a row of "does not apply" would say nothing. */}
            {attestations.some((c) => c.state !== "na") && (
              <Weigh claim="Security attestations">
                <span className="flex flex-wrap gap-x-5 gap-y-1">
                  {attestations.map((c) => (
                    <span key={c.id}>
                      {c.label}: <span className="font-medium text-label-primary">{STATE_TEXT[c.state]}</span>
                      {c.detail ? ` (${c.detail})` : ""}
                      {c.source && (
                        <>
                          {" "}
                          <Source source={c.source} />
                        </>
                      )}
                    </span>
                  ))}
                </span>
                <span className="mt-1 block text-[14px] text-label-tertiary">“Not stated” means the record has no answer either way.</span>
              </Weigh>
            )}
            {x.epcs && <Weigh claim={x.epcs.headline}>{x.epcs.detail}</Weigh>}
            <Weigh claim={priceFact}>
              {x.pricing.lastVerified ? `HeyPsych last checked the vendor’s prices on ${day(x.pricing.lastVerified)}.` : "HeyPsych has not checked the vendor’s prices yet."} Confirm the current price
              {x.pricing.options.length > 1 ? " and which plan includes what you need" : " and what it includes"}
              {x.pricing.fees.length > 0 ? ", and the fees listed with the plans" : ""}.
            </Weigh>
          </dl>
        </Answer>

        {/* 5. How it fits your system */}
        <Answer id="fits" title="How it fits your system">
          {(integrations.length > 0 || replaces.length > 0) && (
            <div className={`grid gap-8 ${integrations.length > 0 && replaces.length > 0 ? "md:grid-cols-2 md:gap-10" : ""}`}>
              {integrations.length > 0 && (
                <div className="min-w-0">
                  <h3 className="hp-subheading">Works with</h3>
                  <p className="mt-2 text-[15.5px] leading-relaxed text-label-primary">
                    {integrations.map((i, k) => (
                      <span key={i.name}>
                        {k > 0 && (k === integrations.length - 1 && x.integrations.length === integrations.length ? " and " : ", ")}
                        <span className="font-medium">{i.name}</span>
                        {i.notes && <span className="text-label-secondary"> ({soft(i.notes)})</span>}
                      </span>
                    ))}
                    {x.integrations.length > integrations.length && (
                      <>
                        {" "}
                        and{" "}
                        <a href="#guide-integrations" className="hp-link">
                          others
                        </a>
                      </>
                    )}
                    .
                  </p>
                  <p className="mt-2 text-[13.5px] text-label-tertiary">As the vendor states them.</p>
                </div>
              )}
              {replaces.length > 0 && (
                <div className="min-w-0">
                  <h3 className="hp-subheading">Could replace</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">Work its record lists that practices otherwise buy separately.</p>
                  <ul className="mt-3 space-y-2">
                    {replaces.map((r) => (
                      <li key={r.id} className="text-[15.5px] leading-relaxed text-label-primary">
                        <span className="font-medium">{r.title}</span>
                        <span className="text-label-secondary">
                          , such as{" "}
                          {r.instead.map((p, i) => (
                            <span key={p.href}>
                              {i > 0 && (i === r.instead.length - 1 ? " or " : ", ")}
                              <Link href={p.href} prefetch={false} className="hp-link">
                                {p.name}
                              </Link>
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          <div className={`flex flex-col gap-4 rounded-2xl bg-evergreen-800 px-6 py-6 text-white sm:flex-row sm:items-center sm:justify-between sm:px-7 ${integrations.length > 0 || replaces.length > 0 ? "mt-8" : ""}`}>
            <p className="max-w-[34rem] text-[16px] leading-relaxed text-white/85">
              Practice Architect places {x.name} in a practice like yours: what it would cover there, what it would replace, and what it would cost at your headcount.
            </p>
            <Link
              href={architectHref}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-[15.5px] font-semibold text-evergreen-800 transition-colors hover:bg-botanical-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-evergreen-800"
            >
              See how this fits my practice <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
        </Answer>
      </div>

      <div className={CONTAINER}>
        {/* Everything else, on request -------------------------------------- */}
        {chapters.length > 0 && (
          <section id="more" aria-labelledby="more-title" className="scroll-mt-24 border-t border-separator py-10 sm:py-12">
            <h2 id="more-title" className="hp-heading">
              More about {x.name}
            </h2>
            <div className="mt-6">
              <GuideChapters chapters={chapters} groupOrder={["The product", "Judging it", "Background"]} subject={x.name} />
            </div>
          </section>
        )}

        <footer className="mb-16 border-t border-separator pt-6">
          <p className="max-w-3xl text-[13.5px] leading-relaxed text-label-tertiary">
            Details come from the vendor and public sources and can change. Check pricing, BAA terms and compliance with the vendor before you buy.{" "}
            <Link href={`/tools/for-clinicians/${categorySlug}`} className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
              More {soft(category.label)}
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );
}
