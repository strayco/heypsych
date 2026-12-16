"use client";

/**
 * Interactive pieces of a clinician tool profile: who it suits (in the
 * reviewer's own words) and what it costs, with a clearly labelled estimate
 * only where the record states a monthly plan price. Every estimate is the
 * cost engine's figure for that plan and headcount, computed on the server;
 * this file only looks it up.
 */

import { useState } from "react";
import { Check, Minus } from "lucide-react";
import type { ClinicianToolExperience, FitSegment, PriceOption } from "@/domains/tools/clinician-experience/model";
import { estimateAt, formatCents } from "@/domains/tools/clinician-experience/format";

const chip = (selected: boolean) =>
  `inline-flex min-h-[40px] items-center rounded-full px-4 text-[14px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none ${
    selected ? "bg-evergreen-800 text-white" : "bg-white text-label-primary ring-1 ring-separator hover:ring-label-tertiary"
  }`;

// ---------------------------------------------------------------------------
// Who it's for
// ---------------------------------------------------------------------------

export function FitExplorer({
  fit,
  bestFor,
  notFor,
  toolName,
}: {
  fit: FitSegment[];
  bestFor: string[];
  notFor: string[];
  toolName: string;
}) {
  const [selected, setSelected] = useState(fit[0]?.id);
  const current = fit.find((f) => f.id === selected) ?? fit[0];

  return (
    <div className="space-y-4">
      {current && (
        <div>
          {fit.length > 1 && (
            <div role="group" aria-label="Kinds of practice" className="mb-4 flex flex-wrap gap-2">
              {fit.map((f) => (
                <button key={f.id} type="button" onClick={() => setSelected(f.id)} aria-pressed={f.id === current.id} className={chip(f.id === current.id)}>
                  {f.label.replace(/^Best for /, "")}
                </button>
              ))}
            </div>
          )}
          <div aria-live="polite" className="rounded-[24px] bg-white p-6 ring-1 ring-separator sm:p-7">
            <p className="text-[13px] font-medium text-label-tertiary">Our reviewers on {toolName}</p>
            <h3 className="hp-heading mt-1.5 text-[24px] sm:text-[26px]">{current.label}</h3>
            <p className="mt-3 max-w-[44rem] text-[16.5px] leading-relaxed text-label-primary">{current.note}</p>
          </div>
        </div>
      )}

      {(bestFor.length > 0 || notFor.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {bestFor.length > 0 && (
            <div className="rounded-[22px] bg-botanical-50 p-5 sm:p-6">
              <p className="text-[15px] font-semibold text-botanical-800">A good fit for</p>
              <ul className="mt-3 space-y-2">
                {bestFor.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[15px] leading-snug text-label-primary">
                    <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-botanical-700" strokeWidth={2.5} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {notFor.length > 0 && (
            <div className="rounded-[22px] bg-caution-50 p-5 sm:p-6">
              <p className="text-[15px] font-semibold text-caution-800">Probably not for</p>
              <ul className="mt-3 space-y-2">
                {notFor.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[15px] leading-snug text-label-primary">
                    <Minus aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-caution-700" strokeWidth={2.5} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// What it costs
// ---------------------------------------------------------------------------

function PriceFootnotes({ pricing }: { pricing: ClinicianToolExperience["pricing"] }) {
  return (
    <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1 border-t border-separator pt-4 text-[13px]">
      {pricing.trialDays > 0 && <span className="text-label-secondary">{pricing.trialDays}-day free trial</span>}
      {pricing.freeTier && <span className="text-label-secondary">Free plan</span>}
      {pricing.lastVerified ? <span className="text-label-tertiary">Prices checked {pricing.lastVerified}</span> : <span className="text-label-tertiary">Price not yet checked by HeyPsych. Confirm with the vendor.</span>}
      {pricing.url && (
        <a href={pricing.url} target="_blank" rel="noopener noreferrer" className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-2 hover:decoration-evergreen-700">
          Vendor pricing <span aria-hidden="true">↗</span>
        </a>
      )}
    </div>
  );
}

export function PricingExplorer({ pricing }: { pricing: ClinicianToolExperience["pricing"] }) {
  const [selectedId, setSelectedId] = useState<string | null>((pricing.options.find((o) => o.estimate) ?? pricing.options[0])?.id ?? null);
  const [providers, setProviders] = useState(1);
  const current: PriceOption | undefined = pricing.options.find((o) => o.id === selectedId) ?? pricing.options[0];

  // The engine's figure for this plan at this headcount (one value when it doesn't depend on headcount).
  const estimate = current?.estimate ?? null;
  const scales = (estimate?.byProviders.length ?? 0) > 1;
  const monthly = estimate ? estimateAt(estimate, providers) : null;
  const maxProviders = estimate?.byProviders.length ?? 1;

  return (
    <div className="space-y-4">
      {pricing.options.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <ul className="grid gap-3 sm:grid-cols-2">
            {pricing.options.map((o) => {
              const isSelected = o.id === current?.id;
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(o.id)}
                    aria-pressed={isSelected}
                    className={`h-full w-full rounded-[22px] p-5 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none ${
                      isSelected ? "bg-evergreen-800 text-white shadow-elevated" : "bg-white ring-1 ring-separator hover:ring-label-tertiary"
                    }`}
                  >
                    <span className={`block text-[15.5px] font-semibold ${isSelected ? "text-white" : "text-label-primary"}`}>{o.name}</span>
                    {o.price && <span className={`mt-1 block text-[22px] font-semibold leading-tight tracking-[-0.01em] tabular-nums ${isSelected ? "text-white" : "text-label-primary"}`}>{o.price}</span>}
                    {o.description && <span className={`mt-2 block text-[14px] leading-snug ${isSelected ? "text-white/80" : "text-label-secondary"}`}>{o.description}</span>}
                  </button>
                </li>
              );
            })}
          </ul>

          <div aria-live="polite" className="self-start rounded-[24px] bg-ivory p-6 xl:sticky xl:top-[140px]">
            {estimate && monthly !== undefined && monthly !== null ? (
              <>
                <p className="text-[13px] font-medium text-label-tertiary">Estimate · {estimate.plan}</p>
                {scales && (
                  <div className="mt-3">
                    <label htmlFor="providers" className="flex items-baseline justify-between text-[14px] text-label-secondary">
                      <span>Providers</span>
                      <span className="font-semibold tabular-nums text-label-primary">{providers}</span>
                    </label>
                    <input
                      id="providers"
                      type="range"
                      min={1}
                      max={maxProviders}
                      value={providers}
                      onChange={(e) => setProviders(Number(e.target.value))}
                      className="mt-2 h-10 w-full accent-[var(--color-accent)]"
                    />
                  </div>
                )}
                <p className="mt-3 text-[40px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-label-primary">
                  {formatCents(monthly)}
                  <span className="ml-1 text-[16px] font-normal text-label-tertiary">/month</span>
                </p>
                <p className="mt-3 text-[13px] leading-relaxed text-label-secondary">
                  An estimate from {estimate.how}. It leaves out add-ons, per-claim or card fees, taxes and group discounts. Confirm on the vendor&apos;s pricing page.
                  {estimate.quoteFrom ? ` From ${estimate.quoteFrom} providers the vendor quotes a custom price.` : ""}
                </p>
              </>
            ) : (
              <>
                <p className="text-[13px] font-medium text-label-tertiary">How it&apos;s priced</p>
                <p className="mt-1 text-[26px] font-semibold leading-tight text-label-primary">
                  {pricing.headline}
                  {pricing.unit && <span className="ml-1.5 text-[16px] font-normal text-label-tertiary">{pricing.unit}</span>}
                </p>
                {pricing.model && <p className="mt-2 text-[15px] text-label-secondary">{pricing.model}</p>}
              </>
            )}
            <PriceFootnotes pricing={pricing} />
          </div>
        </div>
      )}

      {pricing.options.length === 0 && (
        <div className="rounded-[24px] bg-ivory p-6">
          <p className="text-[13px] font-medium text-label-tertiary">How it&apos;s priced</p>
          <p className="mt-1 text-[28px] font-semibold leading-tight text-label-primary">
            {pricing.headline}
            {pricing.unit && <span className="ml-1.5 text-[16px] font-normal text-label-tertiary">{pricing.unit}</span>}
          </p>
          {pricing.model && <p className="mt-2 text-[15px] text-label-secondary">{pricing.model}</p>}
          <PriceFootnotes pricing={pricing} />
        </div>
      )}

      {(pricing.addOns.length > 0 || pricing.fees.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {pricing.addOns.length > 0 && (
            <div className="rounded-[22px] bg-white p-5 ring-1 ring-separator">
              <p className="text-[15px] font-semibold text-label-primary">Add-ons</p>
              <ul className="mt-3 space-y-3">
                {pricing.addOns.map((a) => (
                  <li key={a.id} className="text-[14px] leading-snug">
                    <span className="font-medium text-label-primary">{a.label}</span>
                    {a.price && <span className="text-label-secondary"> · {a.price}</span>}
                    {a.description && <span className="mt-0.5 block text-label-tertiary">{a.description}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {pricing.fees.length > 0 && (
            <div className="rounded-[22px] bg-white p-5 ring-1 ring-separator">
              <p className="text-[15px] font-semibold text-label-primary">Fees</p>
              <ul className="mt-3 space-y-2">
                {pricing.fees.map((f) => (
                  <li key={f.label} className="flex justify-between gap-4 text-[14px]">
                    <span className="text-label-secondary">{f.label}</span>
                    <span className="text-right text-label-primary">{f.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {pricing.notes && <p className="max-w-3xl text-[14px] leading-relaxed text-label-secondary">{pricing.notes}</p>}
    </div>
  );
}
