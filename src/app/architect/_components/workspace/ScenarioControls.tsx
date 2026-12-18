"use client";

/**
 * The assumptions of a version that takes insurance, adjustable inside its
 * preview and nowhere else: the practice as it is stays untouched until the
 * version is applied. The equal caseload is stated as the controlled
 * assumption it is (insurance is not assumed to fill a caseload faster, nor
 * private pay to fill it equally), and changing the caseload says so. The
 * conditions that would make the version earn what the practice earns now
 * come from the economics engine (`conditionsToMatch`); they are conditions,
 * not predictions.
 */

import { conditionsToMatch, confirmAssumption, formatDollars, formatSessions, isEntered, markEntered, type AssumptionKey, type EconomicsAssumptions, type TechnologyCost } from "@/domains/practice-economics";
import { InlineNumber } from "./InlineNumber";
import type { NumberUnit } from "./stage-numbers";

interface Field {
  path: string;
  key: AssumptionKey;
  label: string;
  unit: NumberUnit;
  value: number | null;
  per?: string;
  max?: number;
  integer?: boolean;
  nullable?: boolean;
  write: (a: EconomicsAssumptions, v: number | null) => EconomicsAssumptions;
}

export function ScenarioControls({
  assumptions,
  baseline,
  technology,
  targetProfitCents,
  profitCents,
  edited,
  onEdit,
  onReset,
}: {
  /** The version's assumptions, as previewed. */
  assumptions: EconomicsAssumptions;
  /** The practice as it is, for the caseload comparison. */
  baseline: EconomicsAssumptions;
  technology: TechnologyCost;
  /** What the practice earns now, a year at a full caseload. */
  targetProfitCents: number | null;
  /** What this version earns, a year at a full caseload. */
  profitCents: number | null;
  edited: boolean;
  onEdit: (next: EconomicsAssumptions) => void;
  onReset: () => void;
}) {
  const a = assumptions;
  const ins = a.payers.find((p) => p.kind === "insurance");
  const priv = a.payers.find((p) => p.kind === "private-pay");
  const owner = a.clinicians[0];
  const setPayer = (id: string, patch: Partial<(typeof a.payers)[number]>) => (x: EconomicsAssumptions) => ({ ...x, payers: x.payers.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const fields: Field[] = [
    ...(owner ? [{ path: `clinicians.${owner.id}.sessionsPerWeek`, key: "clinicians" as const, label: owner.pay.kind === "owner" && owner.count === 1 ? "Your sessions booked" : `${owner.label}: sessions booked`, unit: "count" as const, per: "a week", max: 60, value: owner.sessionsPerWeek, write: (x: EconomicsAssumptions, v: number | null) => ({ ...x, clinicians: x.clinicians.map((g) => (g.id === owner.id ? { ...g, sessionsPerWeek: v ?? 0 } : g)) }) }] : []),
    { path: "noShowRate", key: "attendance", label: "Booked sessions missed", unit: "percent", max: 1, value: a.noShowRate, write: (x, v) => ({ ...x, noShowRate: v ?? 0 }) },
    ...(priv ? [{ path: `payers.${priv.id}.ratePerSessionCents`, key: "payers" as const, label: "Your private-pay fee", unit: "dollars" as const, per: "a session", value: priv.ratePerSessionCents, write: (x: EconomicsAssumptions, v: number | null) => setPayer(priv.id, { ratePerSessionCents: v ?? 0 })(x) }] : []),
    ...(ins && priv
      ? [
          {
            path: `payers.${ins.id}.share`,
            key: "payers" as const,
            label: "Sessions paid by insurers",
            unit: "percent" as const,
            max: 1,
            value: ins.share,
            // The mix always adds up: what insurers do not pay for, clients pay.
            write: (x: EconomicsAssumptions, v: number | null) => ({ ...x, payers: x.payers.map((p) => (p.id === ins.id ? { ...p, share: v ?? 0 } : p.kind === "private-pay" ? { ...p, share: Math.round((1 - (v ?? 0)) * 1000) / 1000 } : p)) }),
          },
        ]
      : []),
    ...(ins
      ? [
          { path: `payers.${ins.id}.ratePerSessionCents`, key: "payers" as const, label: "Insurer’s allowed amount", unit: "dollars" as const, per: "a session", value: ins.ratePerSessionCents, write: (x: EconomicsAssumptions, v: number | null) => setPayer(ins.id, { ratePerSessionCents: v ?? 0 })(x) },
          { path: `payers.${ins.id}.collectionRate`, key: "payers" as const, label: "Collected from insurers", unit: "percent" as const, max: 1, value: ins.collectionRate, write: (x: EconomicsAssumptions, v: number | null) => setPayer(ins.id, { collectionRate: v ?? 0 })(x) },
          { path: `payers.${ins.id}.paymentLagMonths`, key: "payers" as const, label: "Insurers pay after", unit: "count" as const, per: ins.paymentLagMonths === 1 ? "month" : "months", integer: true, max: 6, value: ins.paymentLagMonths, write: (x: EconomicsAssumptions, v: number | null) => setPayer(ins.id, { paymentLagMonths: v ?? 0 })(x) },
        ]
      : []),
    { path: "billingServiceRate", key: "billing", label: "Billing service, of insurance collected", unit: "percent", max: 1, nullable: true, value: a.billingServiceRate, write: (x, v) => ({ ...x, billingServiceRate: v }) },
  ];
  const sameCaseload = a.clinicians.length === baseline.clinicians.length && a.clinicians.every((g, i) => g.sessionsPerWeek === baseline.clinicians[i]?.sessionsPerWeek && g.count === baseline.clinicians[i]?.count) && a.noShowRate === baseline.noShowRate;
  // Only when the version earns less: what would close the gap.
  const conditions = targetProfitCents !== null && profitCents !== null && profitCents < targetProfitCents - 100 && ins ? conditionsToMatch(a, technology, targetProfitCents) : null;

  return (
    <div className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-sky-100 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-[15px] font-semibold text-label-primary">This version’s assumptions</h3>
        {edited && (
          <button type="button" onClick={onReset} className="min-h-[36px] text-[13.5px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
            Put them back
          </button>
        )}
      </div>
      <p className="mt-1.5 max-w-[52rem] text-[14px] leading-relaxed text-label-secondary">
        {sameCaseload ? (
          <>
            <span className="font-semibold text-label-primary">The same caseload as your practice now,</span> a controlled assumption: HeyPsych does not assume insurance fills a caseload faster, or that private-pay clients would fill it equally.
          </>
        ) : (
          <>
            <span className="font-semibold text-label-primary">A different caseload from your practice now:</span> you set it for this version, so the comparison includes the change in volume.
          </>
        )}{" "}
        Changes here apply to this preview only.
      </p>
      <div className="mt-3 grid gap-x-8 divide-y divide-separator sm:grid-cols-2 sm:divide-y-0">
        {fields.map((f) => (
          <div key={f.path} className="sm:border-b sm:border-separator">
            <InlineNumber
              label={f.label}
              value={f.value}
              unit={f.unit}
              per={f.per}
              max={f.max}
              integer={f.integer}
              nullable={f.nullable}
              entered={isEntered(a, f.path, f.key)}
              onCommit={(v) => onEdit(markEntered(confirmAssumption(f.write(a, v), f.key), [f.path]))}
            />
          </div>
        ))}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-label-secondary">The wait to be credentialed with each plan is not modeled: HeyPsych has no record of how long it takes. Set how long insurers take to pay instead.</p>
      {conditions && targetProfitCents !== null && (
        <div className="mt-4 border-t border-separator pt-4">
          <h4 className="text-[14px] font-semibold text-label-primary">What would make it earn what your practice earns now</h4>
          <p className="mt-1 max-w-[52rem] text-[14px] leading-relaxed text-label-secondary">
            {formatDollars(targetProfitCents)} a year at a full caseload, before your pay and tax.{" "}
            {conditions.insuranceRateCents !== null && ins && conditions.insuranceRateCents !== ins.ratePerSessionCents ? <>Insurers allowing about {formatDollars(conditions.insuranceRateCents)} a session (here {formatDollars(ins.ratePerSessionCents)}). </> : null}
            {conditions.heldSessionsPerWeek !== null && conditions.heldSessionsNow !== null && Math.abs(conditions.heldSessionsPerWeek - conditions.heldSessionsNow) >= 0.1 ? <>Or holding about {formatSessions(conditions.heldSessionsPerWeek)} sessions a week (here {formatSessions(conditions.heldSessionsNow)}). </> : null}
            Conditions, not predictions: nothing here says a rate or a caseload is reachable.
          </p>
        </div>
      )}
    </div>
  );
}
