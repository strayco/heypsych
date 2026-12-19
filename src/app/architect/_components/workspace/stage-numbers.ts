/**
 * The practice's own numbers, placed in the stage they belong to: what
 * marketing costs where clients find you, missed sessions where they book,
 * the caseload where care happens, fees and collections where money comes
 * in, rent and cover where the practice is run. Each is one value of the
 * economics assumptions, read and written whole; nothing is computed here.
 */

import type { JourneyStageId } from "@/domains/architect/world/practice-map";
import { isEntered, type AssumptionKey, type EconomicsAssumptions } from "@/domains/practice-economics";

export type NumberUnit = "dollars" | "percent" | "count";

export interface StageNumber {
  /** Where the value lives, for marking it as the clinician's own. */
  path: string;
  key: AssumptionKey;
  label: string;
  unit: NumberUnit;
  value: number | null;
  /** Words after the value ("a month", "a session"). */
  per?: string;
  nullable?: boolean;
  max?: number;
  integer?: boolean;
  entered: boolean;
  write: (a: EconomicsAssumptions, v: number | null) => EconomicsAssumptions;
}

function field(a: EconomicsAssumptions, f: Omit<StageNumber, "entered">): StageNumber {
  return { ...f, entered: isEntered(a, f.path, f.key) };
}

export function stageNumbers(stage: JourneyStageId, a: EconomicsAssumptions): StageNumber[] {
  const out: StageNumber[] = [];
  const fixed = (key: "rent" | "staff" | "malpractice" | "marketing" | "other", label: string) =>
    out.push(
      field(a, {
        path: `fixedMonthly.${key}`,
        key,
        label,
        unit: "dollars",
        per: "a month",
        nullable: true,
        value: a.fixedMonthly[key],
        write: (x, v) => ({ ...x, fixedMonthly: { ...x.fixedMonthly, [key]: v } }),
      })
    );
  switch (stage) {
    case "found":
      fixed("marketing", "Marketing and directories");
      break;
    case "welcome":
      out.push(
        field(a, { path: "noShowRate", key: "attendance", label: "Booked sessions missed", unit: "percent", max: 1, value: a.noShowRate, write: (x, v) => ({ ...x, noShowRate: v ?? 0 }) }),
        field(a, {
          path: "lateFee",
          key: "attendance",
          label: "Late-cancellation fee",
          unit: "dollars",
          nullable: true,
          value: a.lateFee?.cents ?? null,
          write: (x, v) => ({ ...x, lateFee: v === null ? null : { cents: v, collectedShare: x.lateFee?.collectedShare ?? 0.5 } }),
        })
      );
      break;
    case "care":
      for (const g of a.clinicians) {
        const who = g.pay.kind === "owner" ? (g.count === 1 ? "You" : g.label) : g.label;
        const set = (patch: Partial<typeof g>) => (x: EconomicsAssumptions) => ({ ...x, clinicians: x.clinicians.map((c) => (c.id === g.id ? { ...c, ...patch } : c)) });
        out.push(
          field(a, { path: `clinicians.${g.id}.sessionsPerWeek`, key: "clinicians", label: `${who}: sessions booked`, unit: "count", per: g.count > 1 ? "a week, each" : "a week", max: 60, value: g.sessionsPerWeek, write: (x, v) => set({ sessionsPerWeek: v ?? 0 })(x) }),
          field(a, { path: `clinicians.${g.id}.weeksPerYear`, key: "clinicians", label: `${who}: working weeks`, unit: "count", per: "a year", integer: true, max: 52, value: g.weeksPerYear, write: (x, v) => (v && v >= 1 ? set({ weeksPerYear: v })(x) : x) })
        );
      }
      break;
    case "paid":
      for (const p of a.payers) {
        const set = (patch: Partial<typeof p>) => (x: EconomicsAssumptions) => ({ ...x, payers: x.payers.map((c) => (c.id === p.id ? { ...c, ...patch } : c)) });
        out.push(
          field(a, { path: `payers.${p.id}.ratePerSessionCents`, key: "payers", label: p.kind === "insurance" ? "Insurer’s allowed amount" : "Your fee", unit: "dollars", per: "a session", value: p.ratePerSessionCents, write: (x, v) => set({ ratePerSessionCents: v ?? 0 })(x) }),
          field(a, { path: `payers.${p.id}.collectionRate`, key: "payers", label: p.kind === "insurance" ? "Collected from insurers" : "Collected from clients", unit: "percent", max: 1, value: p.collectionRate, write: (x, v) => set({ collectionRate: v ?? 0 })(x) })
        );
        if (p.kind === "insurance") {
          out.push(field(a, { path: `payers.${p.id}.paymentLagMonths`, key: "payers", label: "Insurers pay after", unit: "count", per: p.paymentLagMonths === 1 ? "month" : "months", integer: true, max: 6, value: p.paymentLagMonths, write: (x, v) => set({ paymentLagMonths: v ?? 0 })(x) }));
        }
      }
      if (a.payers.some((p) => p.kind === "private-pay")) {
        out.push(field(a, { path: "cardProcessingRate", key: "billing", label: "Card processing", unit: "percent", max: 1, nullable: true, value: a.cardProcessingRate, write: (x, v) => ({ ...x, cardProcessingRate: v }) }));
      }
      if (a.payers.some((p) => p.kind === "insurance")) {
        out.push(field(a, { path: "billingServiceRate", key: "billing", label: "Billing service", unit: "percent", max: 1, nullable: true, value: a.billingServiceRate, write: (x, v) => ({ ...x, billingServiceRate: v }) }));
      }
      break;
    case "run":
      fixed("rent", "Office rent");
      fixed("malpractice", "Malpractice insurance");
      fixed("staff", "Administrative staff");
      fixed("other", "Other fixed costs");
      break;
  }
  return out;
}
