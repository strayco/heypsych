"use client";

/**
 * What a product costs for the practice reading about it: every published
 * plan in one table, the vendor's own price line beside the cost engine's
 * figure at the headcount chosen here, and what each plan includes in the
 * vendor's words. Every figure is the engine's for that plan and headcount,
 * computed on the server (`buildClinicianToolExperience`); this file only
 * looks it up. A plan the engine cannot price shows the vendor's words,
 * never $0; from a vendor's quote headcount the table says "By quote".
 */

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { ClinicianToolExperience, PriceOption } from "@/domains/tools/clinician-experience/model";
import { estimateAt, formatCents } from "@/domains/tools/clinician-experience/format";
import { planRows } from "./plans";

type Pricing = ClinicianToolExperience["pricing"];

function atHeadcount(o: PriceOption, n: number): { text: string; note: string | null; computed: boolean } {
  if (!o.estimate) return { text: o.price ? "As listed" : "Not published", note: null, computed: false };
  if (o.estimate.quoteFrom !== undefined && n >= o.estimate.quoteFrom) return { text: "By quote", note: `The vendor quotes from ${o.estimate.quoteFrom} clinicians`, computed: false };
  // At one clinician the listed price says it; beyond, how the vendor charges explains the figure.
  return { text: formatCents(estimateAt(o.estimate, n)), note: n > 1 && o.estimate.byProviders.length > 1 ? o.estimate.how : null, computed: true };
}

function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  const btn =
    "flex h-11 w-11 items-center justify-center rounded-full bg-white text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-label-tertiary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  return (
    <div role="group" aria-label="Clinicians in your practice" className="flex items-center gap-3">
      <span className="text-[15px] text-label-secondary">Clinicians</span>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="One fewer clinician">
        <Minus aria-hidden className="h-4 w-4" />
      </button>
      <output aria-live="polite" className="hp-figures w-8 text-center text-[20px] font-semibold text-label-primary">
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="One more clinician">
        <Plus aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}

export function PricingTable({ pricing, maxProviders }: { pricing: Pricing; /** The engine's estimates run to this many providers. */ maxProviders: number }) {
  const plans = planRows(pricing);
  const scales = plans.some((o) => (o.estimate?.byProviders.length ?? 0) > 1);
  const ceiling = scales
    ? Math.max(...plans.map((o) => (o.estimate ? (o.estimate.quoteFrom ?? (o.estimate.byProviders.length > 1 ? maxProviders : 1)) : 1)))
    : 1;
  const [n, setN] = useState(1);
  const people = n === 1 ? "one clinician" : `${n} clinicians`;

  if (plans.length === 0) {
    return (
      <div className="rounded-[24px] bg-ivory px-6 py-5">
        <p className="text-[13.5px] font-medium text-label-secondary">How it’s priced</p>
        <p className="mt-1 text-[26px] font-semibold leading-tight text-label-primary">
          {pricing.headline}
          {pricing.unit && <span className="ml-1.5 text-[16px] font-normal text-label-secondary">{pricing.unit}</span>}
        </p>
        {pricing.model && <p className="mt-2 text-[15px] text-label-secondary">{pricing.model}</p>}
      </div>
    );
  }

  return (
    <div>
      {scales && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="text-[15px] text-label-secondary">A month for {people}, from each plan’s published price.</p>
          <Stepper value={n} max={Math.max(1, Math.min(ceiling, maxProviders))} onChange={setN} />
        </div>
      )}

      {/* Wide screens: one table. */}
      <div className="hidden overflow-hidden rounded-[24px] bg-white ring-1 ring-separator md:block">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">Published plans, a month for {people}</caption>
          <thead>
            <tr className="border-b border-separator bg-ivory/60 text-[13px] font-semibold text-label-secondary">
              <th scope="col" className="w-[24%] px-5 py-3">Plan</th>
              <th scope="col" className="w-[22%] px-4 py-3">Listed by the vendor</th>
              <th scope="col" className="w-[18%] px-4 py-3">{scales ? `For ${people}` : "A month"}</th>
              <th scope="col" className="px-5 py-3">What it includes</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((o) => {
              const at = atHeadcount(o, n);
              return (
                <tr key={o.id} className="border-t border-separator align-top first:border-t-0">
                  <th scope="row" className="px-5 py-4 text-[15.5px] font-semibold leading-snug text-label-primary">
                    {o.name}
                  </th>
                  <td className="px-4 py-4 text-[14.5px] leading-snug text-label-secondary">{o.price ?? "Not listed"}</td>
                  <td className="px-4 py-4">
                    <span className={`hp-figures block leading-tight ${at.computed ? "text-[20px] font-semibold text-label-primary" : "text-[15px] font-medium text-label-secondary"}`}>{at.text}</span>
                    {at.note && <span className="mt-1 block text-[12.5px] leading-snug text-label-tertiary">{at.note}</span>}
                  </td>
                  <td className="px-5 py-4 text-[14.5px] leading-relaxed text-label-secondary">{o.description ?? "Not described"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Phones: a card per plan. */}
      <ul className="space-y-3 md:hidden">
        {plans.map((o) => {
          const at = atHeadcount(o, n);
          return (
            <li key={o.id} className="rounded-[20px] bg-white px-4 py-4 ring-1 ring-separator">
              <div className="flex items-start justify-between gap-4">
                <p className="text-[16px] font-semibold leading-snug text-label-primary">{o.name}</p>
                <p className={`hp-figures shrink-0 text-right leading-tight ${at.computed ? "text-[19px] font-semibold text-label-primary" : "text-[14.5px] font-medium text-label-secondary"}`}>{at.text}</p>
              </div>
              <p className="mt-1 text-[14px] leading-snug text-label-secondary">Listed: {o.price ?? "not listed"}</p>
              {at.note && <p className="mt-0.5 text-[13px] leading-snug text-label-tertiary">{at.note}</p>}
              {o.description && <p className="mt-2 text-[14.5px] leading-relaxed text-label-secondary">{o.description}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
