"use client";

/**
 * What a product would cost the practice reading about it.
 *
 * `CostAnswer` answers the question on the profile itself: the lowest
 * published plan at the practice's headcount, what each plan comes to at
 * that size, and what the figure leaves out (add-ons, card and claim fees).
 * `PlanList` is the complete view, plan by plan in the vendor's words, for
 * the "Plans and add-ons" chapter. Both read one headcount (`useHeadcount`),
 * so changing it in one changes the other.
 *
 * Every figure is the cost engine's for that plan and headcount, computed on
 * the server (`buildClinicianToolExperience`); this file only looks it up. A
 * plan the engine cannot price shows the vendor's words, never $0; from a
 * vendor's quote headcount it says "By quote".
 */

import { Minus, Plus } from "lucide-react";
import type { ClinicianToolExperience, PriceOption } from "@/domains/tools/clinician-experience/model";
import { estimateAt, formatCents } from "@/domains/tools/clinician-experience/format";
import { TrackedOutboundLink } from "@/components/tools/clinician/TrackedOutboundLink";
import { planRows } from "./plans";
import { setClinicians, useHeadcount } from "./headcount";

type Pricing = ClinicianToolExperience["pricing"];

interface At {
  text: string;
  note: string | null;
  /** The engine's monthly cents at this headcount; null when it has no figure (quote, vendor's words, unpublished). */
  cents: number | null;
}

function atHeadcount(o: PriceOption, n: number): At {
  if (!o.estimate) return { text: o.price ?? "Not published", note: null, cents: null };
  if (o.estimate.quoteFrom !== undefined && n >= o.estimate.quoteFrom) return { text: "By quote", note: `The vendor quotes from ${o.estimate.quoteFrom} clinicians`, cents: null };
  const cents = estimateAt(o.estimate, n);
  // At one clinician the listed price says it; beyond, how the vendor charges explains the figure.
  return { text: formatCents(cents), note: n > 1 && o.estimate.byProviders.length > 1 ? `Charged as ${o.estimate.how}` : null, cents };
}

/** The most clinicians any plan's estimate covers before the vendor quotes, within the engine's range. */
function ceilingFor(plans: PriceOption[], maxProviders: number): number {
  const scales = plans.some((o) => (o.estimate?.byProviders.length ?? 0) > 1);
  if (!scales) return 1;
  const top = Math.max(...plans.map((o) => (o.estimate ? (o.estimate.quoteFrom ?? (o.estimate.byProviders.length > 1 ? maxProviders : 1)) : 1)));
  return Math.max(1, Math.min(top, maxProviders));
}

function people(n: number) {
  return n === 1 ? "one clinician" : `${n} clinicians`;
}

function Stepper({ value, max, fromPractice }: { value: number; max: number; fromPractice: boolean }) {
  const btn =
    "flex h-11 w-11 items-center justify-center rounded-full bg-white text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-label-tertiary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  return (
    <div>
      <div role="group" aria-label="Clinicians in your practice" className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-medium text-label-primary">Clinicians</span>
        <span className="flex items-center gap-2.5">
          <button type="button" className={btn} onClick={() => setClinicians(value - 1)} disabled={value <= 1} aria-label="One fewer clinician">
            <Minus aria-hidden className="h-4 w-4" />
          </button>
          <output aria-live="polite" className="hp-figures w-8 text-center text-[20px] font-semibold text-label-primary">
            {value}
          </output>
          <button type="button" className={btn} onClick={() => setClinicians(value + 1)} disabled={value >= max} aria-label="One more clinician">
            <Plus aria-hidden className="h-4 w-4" />
          </button>
        </span>
      </div>
      {fromPractice && <p className="mt-1.5 text-[13.5px] text-label-tertiary">Your practice’s headcount, from Practice Architect.</p>}
    </div>
  );
}

/** The answer to "what would it cost at my size?", for the profile's contextual panel. */
export function CostAnswer({ pricing, maxProviders, slug }: { pricing: Pricing; maxProviders: number; slug: string }) {
  const plans = planRows(pricing);
  const ceiling = ceilingFor(plans, maxProviders);
  const { clinicians: n, fromPractice } = useHeadcount(ceiling);
  const rows = plans.map((o) => ({ o, at: atHeadcount(o, n) }));
  const lowest = rows.filter((r) => r.at.cents !== null).sort((a, b) => (a.at.cents as number) - (b.at.cents as number))[0] ?? null;
  const quotedAll = rows.length > 0 && rows.every((r) => r.at.text === "By quote");
  const extras = [...pricing.addOns.map((a) => ({ key: a.id, label: a.label, value: a.price })), ...pricing.fees.map((f) => ({ key: f.label, label: f.label, value: f.value }))];

  return (
    <div>
      <h2 id="cost-title" data-heading="sans" className="font-sans text-[15px] font-semibold tracking-normal text-label-secondary">
        What it would cost
      </h2>

      {lowest ? (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="hp-figures font-display text-[44px] font-semibold leading-none tracking-[-0.02em] text-label-primary">{lowest.at.text}</span>
            <span className="text-[16px] text-label-secondary">a month</span>
          </p>
          <p className="mt-2 text-[15px] leading-snug text-label-secondary">
            For {people(n)}
            {plans.length > 1 ? `, on ${lowest.o.name}, the lowest published plan at this size` : ""}.
          </p>
          {lowest.at.note && <p className="mt-1 text-[13.5px] leading-snug text-label-tertiary">{lowest.at.note}.</p>}
          {/* What the cheapest plan includes, in the vendor's words, qualifies the figure beside it. */}
          {plans.length > 1 && lowest.o.description && (
            <p className="mt-3 border-l-2 border-caution-300 pl-3 text-[14px] leading-snug text-label-secondary">
              <span className="font-medium text-label-primary">{lowest.o.name}:</span> {lowest.o.description}
            </p>
          )}
        </>
      ) : quotedAll ? (
        <>
          <p className="mt-2 font-display text-[34px] font-semibold leading-tight text-label-primary">By quote</p>
          <p className="mt-1.5 text-[15px] leading-snug text-label-secondary">At {people(n)} the vendor quotes a price.</p>
        </>
      ) : pricing.unit ? (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="hp-figures font-display text-[44px] font-semibold leading-none tracking-[-0.02em] text-label-primary">{pricing.headline}</span>
            <span className="text-[16px] text-label-secondary">a month</span>
          </p>
          <p className="mt-2 text-[15px] leading-snug text-label-secondary">{pricing.perProvider ? "Per clinician, from the vendor’s published price." : "From the vendor’s published price."}</p>
        </>
      ) : (
        <>
          <p className="mt-2 font-display text-[30px] font-semibold leading-tight text-label-primary">{pricing.headline}</p>
          {/* How it is charged, unless the headline already says it ("Free for providers" and "Free"). */}
          {pricing.model && !pricing.headline.toLowerCase().includes(pricing.model.toLowerCase()) && <p className="mt-1.5 text-[15px] text-label-secondary">{pricing.model}</p>}
        </>
      )}

      {ceiling > 1 && (
        <div className="mt-5 border-t border-separator pt-4">
          <Stepper value={n} max={ceiling} fromPractice={fromPractice} />
        </div>
      )}

      {plans.length > 1 && (
        <div className="mt-5">
          <h3 data-heading="sans" className="font-sans text-[14px] font-semibold text-label-primary">Each plan at {people(n)}</h3>
          <ul className="mt-1.5 divide-y divide-[var(--color-separator)]">
            {rows.map(({ o, at }) => (
              <li key={o.id} className="flex items-baseline justify-between gap-4 py-2 text-[15px]">
                <span className="min-w-0 text-label-primary">{o.name}</span>
                <span className={`hp-figures shrink-0 text-right ${at.cents !== null ? "font-semibold text-label-primary" : "text-label-secondary"}`}>{at.cents !== null ? `${at.text} a month` : at.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {extras.length > 0 && (
        <div className="mt-5 rounded-[14px] bg-ivory/70 px-4 py-3.5">
          <h3 data-heading="sans" className="font-sans text-[14px] font-semibold text-label-primary">Not in {lowest || plans.length > 1 ? "these figures" : "this price"}</h3>
          <ul className="mt-1.5 space-y-1.5">
            {extras.slice(0, 4).map((e) => (
              <li key={e.key} className="text-[14px] leading-snug text-label-secondary">
                <span className="font-medium text-label-primary">{e.label}</span>
                {e.value && <> · {e.value}</>}
              </li>
            ))}
          </ul>
          {extras.length > 4 && (
            <a href="#guide-plans" className="mt-2 inline-flex min-h-[32px] items-center text-[14px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              Every add-on and fee
            </a>
          )}
        </div>
      )}

      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-label-tertiary">
        {pricing.trialDays > 0 ? <span>{pricing.trialDays}-day free trial.</span> : pricing.freeTier ? <span>Free plan.</span> : null}
        <span>{pricing.lastVerified ? `Prices checked ${day(pricing.lastVerified)}.` : "Prices not yet checked by HeyPsych."}</span>
        {pricing.url && (
          <TrackedOutboundLink href={pricing.url} rel="noopener noreferrer" productSlug={slug} kind="pricing" className="inline-flex min-h-[32px] items-center font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
            Vendor pricing <span aria-hidden="true">&nbsp;↗</span>
          </TrackedOutboundLink>
        )}
      </p>
    </div>
  );
}

/** "15 September 2026" from a record's ISO date. */
function day(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** Every plan in the vendor's words, at the profile's headcount: the complete view behind the cost answer. */
export function PlanList({ pricing, maxProviders }: { pricing: Pricing; maxProviders: number }) {
  const plans = planRows(pricing);
  const ceiling = ceilingFor(plans, maxProviders);
  const { clinicians: n, fromPractice } = useHeadcount(ceiling);

  if (plans.length === 0) {
    return (
      <div className="rounded-[18px] bg-ivory px-5 py-4">
        <p className="text-[13.5px] font-medium text-label-secondary">How it’s priced</p>
        <p className="mt-1 text-[24px] font-semibold leading-tight text-label-primary">
          {pricing.headline}
          {pricing.unit && <span className="ml-1.5 text-[16px] font-normal text-label-secondary">{pricing.unit}</span>}
        </p>
        {pricing.model && <p className="mt-2 text-[15px] text-label-secondary">{pricing.model}</p>}
      </div>
    );
  }

  return (
    <div>
      {ceiling > 1 && (
        <div className="mb-4 rounded-[18px] bg-white px-4 py-3 ring-1 ring-separator">
          <Stepper value={n} max={ceiling} fromPractice={fromPractice} />
        </div>
      )}
      <ul className="space-y-3">
        {plans.map((o) => {
          const at = atHeadcount(o, n);
          return (
            <li key={o.id} className="rounded-[18px] bg-white px-4 py-4 ring-1 ring-separator sm:px-5">
              <div className="flex items-start justify-between gap-4">
                <p className="text-[16.5px] font-semibold leading-snug text-label-primary">{o.name}</p>
                <p className={`hp-figures shrink-0 text-right leading-tight ${at.cents !== null ? "text-[19px] font-semibold text-label-primary" : "text-[14.5px] font-medium text-label-secondary"}`}>
                  {at.text}
                  {at.cents !== null && <span className="block text-[12.5px] font-normal text-label-tertiary">a month, {people(n)}</span>}
                </p>
              </div>
              <p className="mt-1 text-[14px] leading-snug text-label-secondary">Listed by the vendor: {o.price ?? "not listed"}</p>
              {at.note && <p className="mt-0.5 text-[13px] leading-snug text-label-tertiary">{at.note}.</p>}
              {o.description && <p className="mt-2 text-[14.5px] leading-relaxed text-label-secondary">{o.description}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
