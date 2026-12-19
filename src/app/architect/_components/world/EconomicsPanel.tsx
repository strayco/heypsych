"use client";

/**
 * Your numbers: the practice's economics, live.
 *
 * Every edit re-runs the authoritative engine and says what changed and by
 * how much, so cause and effect stay visible. Software cost is not typed in:
 * it comes from the tools chosen in this practice, priced for the number of
 * clinicians in the model, so adding a clinician here reprices per-seat
 * tools too. Example values are labelled until the clinician makes them
 * their own.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import {
  ASSUMPTION_LABELS,
  computeEconomics,
  confirmAssumption,
  isEntered,
  markEntered,
  formatDollars,
  formatPercent,
  formatSessions,
  monthlyOperatingProfitCents,
  type AssumptionKey,
  type ClinicianGroup,
  type ClinicianPay,
  type EconomicsAssumptions,
  type EconomicsFigures,
  type Payer,
} from "@/domains/practice-economics";
import type { DerivedPracticeModel } from "@/domains/architect/services/practice-model";
import { headcountFromProfile } from "@/domains/practice-economics/examples";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { explainCostChange, type CostChangeExplanation } from "@/domains/architect/services/cost-explanation";
import type { ProjectCostSummary } from "@/domains/architect/services/project-summary-service";
import { BlueprintOffer } from "@/components/blueprint/BlueprintOffer";
import { COMMERCE_UI_ENABLED } from "@/lib/config/launch";
import Link from "next/link";

// ============================================================================
// FIELDS
// ============================================================================

type Unit = "dollars" | "percent" | "count";

function toText(value: number | null, unit: Unit): string {
  if (value === null) return "";
  if (unit === "dollars") return String(Math.round(value) / 100);
  if (unit === "percent") return String(Math.round(value * 1000) / 10);
  return String(value);
}

function fromText(text: string, unit: Unit): number | null | undefined {
  const t = text.replace(/[,$%\s]/g, "");
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return undefined;
  if (unit === "dollars") return Math.round(n * 100);
  if (unit === "percent") return n / 100;
  return n;
}

function NumberField({
  label,
  value,
  unit,
  onChange,
  nullable = false,
  max,
  integer = false,
  hint,
  id,
  entered,
}: {
  label: string;
  value: number | null;
  unit: Unit;
  onChange: (v: number | null) => void;
  nullable?: boolean;
  max?: number;
  integer?: boolean;
  hint?: string;
  id: string;
  /** Whether the clinician set this value; undefined shows no mark. */
  entered?: boolean;
}) {
  const [text, setText] = useState(toText(value, unit));
  const [invalid, setInvalid] = useState(false);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(toText(value, unit));
  }, [value, unit]);

  return (
    <div>
      <label htmlFor={id} className="block text-[13px] text-label-secondary">
        {label}
        {entered === false && value !== null && <span className="sr-only"> (an example value)</span>}
      </label>
      <div className={`hp-field mt-1 flex items-center rounded-lg border bg-surface px-2.5 focus-within:ring-2 focus-within:ring-accent ${invalid ? "border-negative" : "border-separator"}`}>
        {unit === "dollars" && <span aria-hidden className="text-[14px] text-label-tertiary">$</span>}
        <input
          id={id}
          inputMode="decimal"
          value={text}
          placeholder={nullable ? "Not entered" : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onFocus={() => (focused.current = true)}
          onBlur={() => {
            focused.current = false;
            setText(toText(value, unit));
            setInvalid(false);
          }}
          onChange={(e) => {
            setText(e.target.value);
            let parsed = fromText(e.target.value, unit);
            if (parsed === null && !nullable) parsed = undefined;
            if (typeof parsed === "number") {
              if (integer) parsed = Math.round(parsed);
              if (max !== undefined && parsed > max) parsed = undefined;
            }
            if (parsed === undefined) {
              setInvalid(e.target.value.trim() !== "" || !nullable);
              return;
            }
            setInvalid(false);
            onChange(parsed);
          }}
          className="min-w-0 flex-1 bg-transparent py-1.5 pl-1 text-[15px] tabular-nums text-label-primary outline-none"
        />
        {unit === "percent" && <span aria-hidden className="text-[14px] text-label-tertiary">%</span>}
      </div>
      {entered === false && value !== null && (
        <p aria-hidden className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-caution-800">
          <span className="h-1.5 w-1.5 rounded-full bg-caution-500" />
          Example
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[12px] text-label-tertiary">
          {hint}
        </p>
      )}
    </div>
  );
}

function Group({
  title,
  assumption,
  economics,
  onConfirm,
  children,
}: {
  title: string;
  assumption: AssumptionKey | AssumptionKey[];
  economics: EconomicsAssumptions;
  onConfirm: (keys: AssumptionKey[]) => void;
  children: React.ReactNode;
}) {
  const keys = Array.isArray(assumption) ? assumption : [assumption];
  // One value at a time: the group reads as the clinician's only when every value in it is (a cost not entered is not an example).
  const isExample = keys.some((k) => groupPaths(economics, k).some((path) => !(path.startsWith("fixedMonthly.") && economics.fixedMonthly[path.slice(13) as keyof typeof economics.fixedMonthly] === null) && !(path === "billingServiceRate" && economics.billingServiceRate === null) && !(path === "cardProcessingRate" && economics.cardProcessingRate === null) && !isEntered(economics, path, k)));
  return (
    <fieldset className="rounded-2xl border border-separator bg-surface p-4">
      <legend className="sr-only">{title}</legend>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold text-label-primary" aria-hidden>
          {title}
        </h3>
        {isExample ? (
          // What the group is (examples), and the one thing to do about it (confirm them), kept apart.
          <span className="flex items-center gap-1">
            <span className="rounded-full bg-caution-tint px-2.5 py-1 text-[12px] font-medium text-caution-900">Examples</span>
            <button
              type="button"
              onClick={() => onConfirm(keys)}
              aria-label={`Confirm the example values for ${title.toLowerCase()} as yours`}
              className="-mr-2 min-h-[44px] rounded-full px-3 text-[13px] font-semibold text-evergreen-800 underline decoration-evergreen-700/50 underline-offset-4 hover:bg-fill-quaternary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60"
            >
              Confirm
            </button>
          </span>
        ) : (
          <span className="rounded-full bg-fill-quaternary px-2.5 py-1 text-[12px] font-medium text-label-secondary">Your values</span>
        )}
      </div>
      <div className="space-y-3">{children}</div>
    </fieldset>
  );
}

const PAY_KINDS: { value: ClinicianPay["kind"]; label: string }[] = [
  { value: "owner", label: "Owner (paid from profit)" },
  { value: "percent-of-collections", label: "Share of collections" },
  { value: "per-session", label: "Per session" },
  { value: "salary", label: "Salary" },
];

function defaultPay(kind: ClinicianPay["kind"]): ClinicianPay {
  switch (kind) {
    case "owner":
      return { kind };
    case "percent-of-collections":
      return { kind, rate: 0.6 };
    case "per-session":
      return { kind, cents: 7_000 };
    case "salary":
      return { kind, annualCents: 7_500_000, burdenRate: 0.12 };
  }
}

/** Every value a group holds, by path (see `entered` in the economics schema). */
function groupPaths(a: EconomicsAssumptions, key: AssumptionKey): string[] {
  switch (key) {
    case "clinicians":
      return a.clinicians.flatMap((g) => ["sessionsPerWeek", "weeksPerYear", "pay"].map((f) => `clinicians.${g.id}.${f}`));
    case "payers":
      return a.payers.flatMap((p) => ["share", "ratePerSessionCents", "collectionRate", "paymentLagMonths"].map((f) => `payers.${p.id}.${f}`));
    case "attendance":
      return ["noShowRate", "lateFee", "lateFee.collectedShare"];
    case "billing":
      return ["billingServiceRate", "cardProcessingRate"];
    case "startup":
      return a.startupCosts.map((s) => `startup.${s.id}`);
    case "ramp":
      return ["rampMonths", "startingCaseloadShare"];
    case "reserve":
      return ["reserveMonths"];
    case "ownerIncome":
      return ["ownerTargetAnnualCents"];
    default:
      return [`fixedMonthly.${key}`];
  }
}

// ============================================================================
// RESULT
// ============================================================================

interface Change {
  label: string;
  text: string;
}

function describeChanges(prev: EconomicsFigures, next: EconomicsFigures): Change[] {
  const out: Change[] = [];
  const money = (label: string, a: number, b: number) => {
    const d = b - a;
    if (Math.abs(d) >= 100) out.push({ label, text: `${d > 0 ? "+" : "−"}${formatDollars(Math.abs(d))}` });
  };
  money("Operating profit", prev.annual.operatingProfitCents, next.annual.operatingProfitCents);
  money("Revenue", prev.annual.revenueCents, next.annual.revenueCents);
  money("Software", prev.technology.knownMonthlyCents * 12, next.technology.knownMonthlyCents * 12);
  const a = prev.breakEven.sessionsPerWeek;
  const b = next.breakEven.sessionsPerWeek;
  if (a !== null && b !== null && Math.abs(b - a) >= 0.05) {
    out.push({ label: "Break-even", text: `${b > a ? "+" : "−"}${formatSessions(Math.abs(b - a))} sessions/week` });
  }
  money("Startup capital", prev.startup.totalCents, next.startup.totalCents);
  return out;
}

// ============================================================================
// PANEL
// ============================================================================

export function EconomicsPanel({
  project,
  model,
  displayMap,
  onChange,
}: {
  project: PracticeProject;
  /** The derived practice model, computed once by Practice Architect. */
  model: DerivedPracticeModel;
  displayMap: Map<string, ArchitectProductDisplay>;
  onChange: (economics: EconomicsAssumptions) => void;
}) {
  const economics = model.assumptions;
  const headcount = model.headcount;
  const tech = useMemo(() => ({ summary: model.cost, technology: model.technology }), [model]);
  const result = model.economics;

  // What the clinician's last edit changed. Recomputations they did not
  // cause (the catalog finishing loading, a published price) update the
  // baseline silently rather than being reported as their change.
  const previous = useRef<{ figures: EconomicsFigures; summary: ProjectCostSummary; headcount: number } | null>(null);
  const editPending = useRef(false);
  const [changes, setChanges] = useState<Change[]>([]);
  const [softwareWhy, setSoftwareWhy] = useState<CostChangeExplanation | null>(null);
  useEffect(() => {
    if (result.status !== "complete") return;
    if (previous.current && editPending.current) {
      const c = describeChanges(previous.current.figures, result.figures);
      if (c.length) setChanges(c);
      const why = explainCostChange(previous.current.summary, tech.summary, {
        headcountBefore: previous.current.headcount,
        headcountAfter: headcount,
        priceCheckedOn: (slug) => displayMap.get(slug)?.priceVerifiedOn,
      });
      setSoftwareWhy(why.lines.length ? why : null);
    }
    editPending.current = false;
    previous.current = { figures: result.figures, summary: tech.summary, headcount };
  }, [result, tech.summary, headcount, displayMap]);

  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    trackArchitectEvent("architect_economics_open", { source: project.economics ? "saved" : "examples" });
  }, [project.economics]);

  const edits = useRef(0);
  /** An edit: the group becomes the clinician's for the engine, and this one value is marked as theirs. */
  const update = (next: EconomicsAssumptions, key: AssumptionKey, path?: string) => {
    editPending.current = true;
    edits.current += 1;
    if (edits.current === 1) trackArchitectEvent("architect_economics_edit", { source: key });
    onChange(markEntered(confirmAssumption(next, key), path ? [path] : []));
  };
  /** "These are right": every value in the group is the clinician's. */
  const confirm = (keys: AssumptionKey[]) => {
    onChange(markEntered(keys.reduce((acc, k) => confirmAssumption(acc, k), economics), keys.flatMap((k) => groupPaths(economics, k))));
  };
  const mine = (path: string, key: AssumptionKey) => isEntered(economics, path, key);

  const setGroup = (i: number, patch: Partial<ClinicianGroup>, field?: string) =>
    update({ ...economics, clinicians: economics.clinicians.map((g, j) => (j === i ? { ...g, ...patch } : g)) }, "clinicians", field ? `clinicians.${economics.clinicians[i].id}.${field}` : undefined);
  const setPayer = (i: number, patch: Partial<Payer>, field?: string) =>
    update({ ...economics, payers: economics.payers.map((p, j) => (j === i ? { ...p, ...patch } : p)) }, "payers", field ? `payers.${economics.payers[i].id}.${field}` : undefined);
  const shareSum = economics.payers.reduce((t, p) => t + p.share, 0);

  const profileHeadcount = headcountFromProfile(project.profile);

  return (
    <div className="mx-auto grid w-full max-w-[1600px] gap-5 px-2 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="space-y-4">
        <div>
          <h2 className="hp-heading">Your numbers</h2>
          <p className="mt-1 max-w-2xl text-[15px] leading-relaxed text-label-secondary">
            Change any value and every result updates. A value marked <span className="font-medium text-caution-800">Example</span> is HeyPsych’s placeholder, not a benchmark, until you set it. Software comes from the tools in your practice, priced for the clinicians below.
          </p>
        </div>

        <Group title="Clinicians and caseload" assumption="clinicians" economics={economics} onConfirm={confirm}>
          {economics.clinicians.map((g, i) => (
            <div key={g.id} className="rounded-xl bg-surface-secondary p-3">
              <div className="grid gap-3 sm:grid-cols-[1.4fr_0.8fr_1fr_1fr]">
                <div>
                  <label htmlFor={`cg-${g.id}-label`} className="block text-[13px] text-label-secondary">Group</label>
                  <input
                    id={`cg-${g.id}-label`}
                    value={g.label}
                    maxLength={60}
                    onChange={(e) => e.target.value.trim() && setGroup(i, { label: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-separator bg-surface px-2.5 py-1.5 text-[15px] text-label-primary"
                  />
                </div>
                <div>
                  <span id={`cg-${g.id}-count-label`} className="block text-[13px] text-label-secondary">Clinicians</span>
                  <div className="mt-1 flex items-center gap-1" role="group" aria-labelledby={`cg-${g.id}-count-label`}>
                    <button type="button" aria-label={`Fewer ${g.label}`} disabled={g.count <= 1} onClick={() => setGroup(i, { count: g.count - 1 })} className="rounded-lg border border-separator bg-surface p-1.5 disabled:opacity-40">
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <output aria-live="polite" className="w-8 text-center text-[15px] tabular-nums text-label-primary">{g.count}</output>
                    <button type="button" aria-label={`More ${g.label}`} disabled={g.count >= 200} onClick={() => setGroup(i, { count: g.count + 1 })} className="rounded-lg border border-separator bg-surface p-1.5 disabled:opacity-40">
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <NumberField id={`cg-${g.id}-spw`} label="Sessions a week, each" unit="count" max={60} value={g.sessionsPerWeek} entered={mine(`clinicians.${g.id}.sessionsPerWeek`, "clinicians")} onChange={(v) => setGroup(i, { sessionsPerWeek: v ?? 0 }, "sessionsPerWeek")} />
                <NumberField id={`cg-${g.id}-wpy`} label="Working weeks a year" unit="count" integer max={52} value={g.weeksPerYear} entered={mine(`clinicians.${g.id}.weeksPerYear`, "clinicians")} onChange={(v) => v && v >= 1 && setGroup(i, { weeksPerYear: v }, "weeksPerYear")} />
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
                <div>
                  <label htmlFor={`cg-${g.id}-pay`} className="block text-[13px] text-label-secondary">How they are paid</label>
                  <select
                    id={`cg-${g.id}-pay`}
                    value={g.pay.kind}
                    onChange={(e) => setGroup(i, { pay: defaultPay(e.target.value as ClinicianPay["kind"]) }, "pay")}
                    className="mt-1 w-full rounded-lg border border-separator bg-surface px-2 py-1.5 text-[15px] text-label-primary"
                  >
                    {PAY_KINDS.map((k) => (
                      <option key={k.value} value={k.value}>{k.label}</option>
                    ))}
                  </select>
                </div>
                {g.pay.kind === "percent-of-collections" && (
                  <NumberField id={`cg-${g.id}-rate`} label="Their share" unit="percent" max={1} value={g.pay.rate} entered={mine(`clinicians.${g.id}.pay`, "clinicians")} onChange={(v) => setGroup(i, { pay: { kind: "percent-of-collections", rate: v ?? 0 } }, "pay")} />
                )}
                {g.pay.kind === "per-session" && (
                  <NumberField id={`cg-${g.id}-ps`} label="Per session" unit="dollars" value={g.pay.cents} entered={mine(`clinicians.${g.id}.pay`, "clinicians")} onChange={(v) => setGroup(i, { pay: { kind: "per-session", cents: v ?? 0 } }, "pay")} />
                )}
                {g.pay.kind === "salary" && (
                  <>
                    <NumberField id={`cg-${g.id}-sal`} label="Salary each, a year" unit="dollars" value={g.pay.annualCents} entered={mine(`clinicians.${g.id}.pay`, "clinicians")} onChange={(v) => g.pay.kind === "salary" && setGroup(i, { pay: { ...g.pay, annualCents: v ?? 0 } }, "pay")} />
                    <NumberField id={`cg-${g.id}-burden`} label="Taxes and benefits" unit="percent" max={1} value={g.pay.burdenRate} entered={mine(`clinicians.${g.id}.pay`, "clinicians")} onChange={(v) => g.pay.kind === "salary" && setGroup(i, { pay: { ...g.pay, burdenRate: v ?? 0 } }, "pay")} />
                  </>
                )}
                {economics.clinicians.length > 1 && (
                  <button
                    type="button"
                    onClick={() => update({ ...economics, clinicians: economics.clinicians.filter((_, j) => j !== i) }, "clinicians")}
                    className="inline-flex items-center gap-1 justify-self-start rounded-lg px-2 py-1.5 text-[13px] text-label-secondary hover:text-negative"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove group
                  </button>
                )}
              </div>
            </div>
          ))}
          {economics.clinicians.length < 12 && (
            <button
              type="button"
              onClick={() =>
                update(
                  {
                    ...economics,
                    clinicians: [
                      ...economics.clinicians,
                      { id: `g${Date.now().toString(36)}`, label: "Contract clinicians", count: 1, sessionsPerWeek: 25, weeksPerYear: 46, pay: { kind: "percent-of-collections", rate: 0.6 } },
                    ],
                  },
                  "clinicians"
                )
              }
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-label-primary underline underline-offset-2"
            >
              <Plus className="h-3.5 w-3.5" /> Add a clinician group
            </button>
          )}
          {headcount !== profileHeadcount && (
            <p className="text-[13px] text-label-tertiary">
              Your practice details describe {profileHeadcount} {profileHeadcount === 1 ? "clinician" : "clinicians"}; this model has {headcount}. Software is priced for {headcount}.
            </p>
          )}
        </Group>

        <Group title="Fees, payer mix and collections" assumption="payers" economics={economics} onConfirm={confirm}>
          {economics.payers.map((p, i) => (
            <div key={p.id} className="grid gap-3 rounded-xl bg-surface-secondary p-3 sm:grid-cols-5">
              <div className="sm:col-span-5 flex items-center justify-between">
                <span className="text-[14px] font-medium text-label-primary">{p.label}</span>
                {economics.payers.length > 1 && (
                  <button type="button" onClick={() => update({ ...economics, payers: economics.payers.filter((_, j) => j !== i) }, "payers")} className="text-[13px] text-label-secondary hover:text-negative">
                    Remove
                  </button>
                )}
              </div>
              <NumberField id={`p-${p.id}-share`} label="Share of sessions" unit="percent" max={1} value={p.share} entered={mine(`payers.${p.id}.share`, "payers")} onChange={(v) => setPayer(i, { share: v ?? 0 }, "share")} />
              <NumberField id={`p-${p.id}-rate`} label={p.kind === "insurance" ? "Allowed amount" : "Fee per session"} unit="dollars" value={p.ratePerSessionCents} entered={mine(`payers.${p.id}.ratePerSessionCents`, "payers")} onChange={(v) => setPayer(i, { ratePerSessionCents: v ?? 0 }, "ratePerSessionCents")} />
              <NumberField id={`p-${p.id}-coll`} label="Collected" unit="percent" max={1} value={p.collectionRate} entered={mine(`payers.${p.id}.collectionRate`, "payers")} onChange={(v) => setPayer(i, { collectionRate: v ?? 0 }, "collectionRate")} />
              <NumberField id={`p-${p.id}-lag`} label="Paid after (months)" unit="count" integer max={6} value={p.paymentLagMonths} entered={mine(`payers.${p.id}.paymentLagMonths`, "payers")} onChange={(v) => setPayer(i, { paymentLagMonths: v ?? 0 }, "paymentLagMonths")} />
            </div>
          ))}
          {Math.abs(shareSum - 1) > 0.001 && (
            <p role="alert" className="rounded-lg bg-negative-tint px-3 py-2 text-[14px] text-negative-700">
              Shares add up to {formatPercent(shareSum, 1)}. Make them add up to 100% to see results.
            </p>
          )}
          {economics.payers.length < 2 && (
            <button
              type="button"
              onClick={() => {
                const kind = economics.payers[0]?.kind === "insurance" ? "private-pay" : "insurance";
                update(
                  {
                    ...economics,
                    payers: [
                      ...economics.payers,
                      kind === "insurance"
                        ? { id: "insurance", label: "Insurance", kind, share: 0, ratePerSessionCents: 11_000, collectionRate: 0.92, paymentLagMonths: 1 }
                        : { id: "private-pay", label: "Private pay", kind, share: 0, ratePerSessionCents: 17_500, collectionRate: 0.98, paymentLagMonths: 0 },
                    ],
                  },
                  "payers"
                );
              }}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-label-primary underline underline-offset-2"
            >
              <Plus className="h-3.5 w-3.5" /> Add {economics.payers[0]?.kind === "insurance" ? "private pay" : "insurance"}
            </button>
          )}
        </Group>

        <Group title="No-shows and late fees" assumption="attendance" economics={economics} onConfirm={confirm}>
          <div className="grid gap-3 sm:grid-cols-3">
            <NumberField id="noshow" label="Booked sessions missed" unit="percent" max={1} value={economics.noShowRate} entered={mine("noShowRate", "attendance")} onChange={(v) => update({ ...economics, noShowRate: v ?? 0 }, "attendance", "noShowRate")} />
            <NumberField
              id="latefee"
              label="Late-cancellation fee"
              unit="dollars"
              nullable
              hint="Leave empty if you don't charge one"
              value={economics.lateFee?.cents ?? null}
              entered={mine("lateFee", "attendance")}
              onChange={(v) => update({ ...economics, lateFee: v === null ? null : { cents: v, collectedShare: economics.lateFee?.collectedShare ?? 0.5 } }, "attendance", "lateFee")}
            />
            {economics.lateFee && (
              <NumberField id="latefee-coll" label="Fee actually collected" unit="percent" max={1} value={economics.lateFee.collectedShare} entered={mine("lateFee.collectedShare", "attendance")} onChange={(v) => economics.lateFee && update({ ...economics, lateFee: { ...economics.lateFee, collectedShare: v ?? 0 } }, "attendance", "lateFee.collectedShare")} />
            )}
          </div>
        </Group>

        <Group title="Monthly costs" assumption={["billing", "rent", "staff", "malpractice", "marketing", "other"]} economics={economics} onConfirm={confirm}>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["rent", "Office rent"],
                ["staff", "Admin staff (incl. taxes)"],
                ["malpractice", "Malpractice insurance"],
                ["marketing", "Marketing and directories"],
                ["other", "Other fixed costs"],
              ] as const
            ).map(([key, label]) => (
              <NumberField
                key={key}
                id={`fixed-${key}`}
                label={`${label} / month`}
                unit="dollars"
                nullable
                value={economics.fixedMonthly[key]}
                entered={mine(`fixedMonthly.${key}`, key)}
                onChange={(v) => update({ ...economics, fixedMonthly: { ...economics.fixedMonthly, [key]: v } }, key, `fixedMonthly.${key}`)}
              />
            ))}
            <NumberField id="billing-rate" label="Billing service (% of insurance)" unit="percent" nullable max={1} value={economics.billingServiceRate} entered={mine("billingServiceRate", "billing")} onChange={(v) => update({ ...economics, billingServiceRate: v }, "billing", "billingServiceRate")} />
            <NumberField id="card-rate" label="Card processing (% of private pay)" unit="percent" nullable max={1} value={economics.cardProcessingRate} entered={mine("cardProcessingRate", "billing")} onChange={(v) => update({ ...economics, cardProcessingRate: v }, "billing", "cardProcessingRate")} />
          </div>
          <p className="text-[13px] text-label-tertiary">
            Practice software: {formatDollars(tech.technology.knownMonthlyCents)}/month from your Architect choices
            {tech.technology.unpricedCount > 0 && `, plus ${tech.technology.unpricedCount} without a published price (not counted as $0)`}.
            Empty fields are left out and listed as not included.
          </p>
        </Group>

        <Group title="Getting started" assumption={["startup", "ramp", "reserve", "ownerIncome"]} economics={economics} onConfirm={confirm}>
          <div className="space-y-2">
            {economics.startupCosts.map((item, i) => (
              <div key={item.id} className="grid grid-cols-[1fr_9rem_auto] items-end gap-2">
                <div>
                  <label htmlFor={`su-${item.id}`} className="block text-[13px] text-label-secondary">One-time cost</label>
                  <input
                    id={`su-${item.id}`}
                    value={item.label}
                    maxLength={80}
                    onChange={(e) => e.target.value.trim() && update({ ...economics, startupCosts: economics.startupCosts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }, "startup")}
                    className="mt-1 w-full rounded-lg border border-separator bg-surface px-2.5 py-1.5 text-[15px] text-label-primary"
                  />
                </div>
                <NumberField id={`su-${item.id}-c`} label="Amount" unit="dollars" value={item.cents} entered={mine(`startup.${item.id}`, "startup")} onChange={(v) => update({ ...economics, startupCosts: economics.startupCosts.map((x, j) => (j === i ? { ...x, cents: v ?? 0 } : x)) }, "startup", `startup.${item.id}`)} />
                <button type="button" aria-label={`Remove ${item.label}`} onClick={() => update({ ...economics, startupCosts: economics.startupCosts.filter((_, j) => j !== i) }, "startup")} className="mb-1 rounded-lg p-1.5 text-label-secondary hover:text-negative">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {economics.startupCosts.length < 30 && (
              <button
                type="button"
                onClick={() => update({ ...economics, startupCosts: [...economics.startupCosts, { id: `s${Date.now().toString(36)}`, label: "Other one-time cost", cents: 0 }] }, "startup")}
                className="inline-flex items-center gap-1.5 text-[14px] font-medium text-label-primary underline underline-offset-2"
              >
                <Plus className="h-3.5 w-3.5" /> Add a one-time cost
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <NumberField id="ramp" label="Months to a full caseload" unit="count" integer max={24} value={economics.rampMonths} entered={mine("rampMonths", "ramp")} onChange={(v) => update({ ...economics, rampMonths: v ?? 0 }, "ramp", "rampMonths")} />
            <NumberField id="ramp-start" label="Caseload in month 1" unit="percent" max={1} value={economics.startingCaseloadShare} entered={mine("startingCaseloadShare", "ramp")} onChange={(v) => update({ ...economics, startingCaseloadShare: v ?? 0 }, "ramp", "startingCaseloadShare")} />
            <NumberField id="reserve" label="Reserve (months of fixed costs)" unit="count" integer max={12} value={economics.reserveMonths} entered={mine("reserveMonths", "reserve")} onChange={(v) => update({ ...economics, reserveMonths: v ?? 0 }, "reserve", "reserveMonths")} />
            <NumberField id="owner-target" label="Your income target / year" unit="dollars" nullable value={economics.ownerTargetAnnualCents} entered={mine("ownerTargetAnnualCents", "ownerIncome")} onChange={(v) => update({ ...economics, ownerTargetAnnualCents: v }, "ownerIncome", "ownerTargetAnnualCents")} />
          </div>
        </Group>
      </div>

      {result.status === "complete" && (
        // Phones: what these numbers give stays in view while they are edited: the month's operating
        // profit (Practice Architect's figure), what opening takes and what covers the costs. It is in the
        // flow and as wide as the fields, so any field can be scrolled clear of it; it leads to the full result.
        <a
          href="#economics-result-title"
          className="sticky bottom-0 z-20 block rounded-2xl bg-evergreen-900 px-4 py-3 text-white shadow-card-1 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/60 lg:hidden"
        >
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-[13px] text-white/80">Monthly operating profit</span>
            <span className="text-[19px] font-semibold tabular-nums">{formatDollars(monthlyOperatingProfitCents(result.figures))}</span>
          </span>
          <span className="mt-1 flex items-baseline justify-between gap-3 text-[13px] text-white/80">
            <span>
              To open <span className="font-semibold tabular-nums text-white">{formatDollars(result.figures.startup.totalCents)}</span>
            </span>
            <span>
              Break-even{" "}
              <span className="font-semibold tabular-nums text-white">{result.figures.breakEven.sessionsPerWeek === null ? "not reached" : `${formatSessions(result.figures.breakEven.sessionsPerWeek)} a week`}</span>
            </span>
          </span>
        </a>
      )}
      <aside className="space-y-4 lg:sticky lg:top-36" aria-label="Results">
        <ResultCard result={result} changes={changes} softwareWhy={softwareWhy} />
        {COMMERCE_UI_ENABLED ? (
          <BlueprintOffer project={{ ...project, economics }} surface="architect-economics" />
        ) : (
          <p className="px-1 text-[14px] text-label-secondary">
            Your launch plan is one step down from your practice, ready to print.{" "}
            <Link href="/blueprint/example" className="font-medium text-label-primary underline underline-offset-2">
              See a sample practice report
            </Link>
            .
          </p>
        )}
      </aside>
    </div>
  );
}

function ResultCard({
  result,
  changes,
  softwareWhy,
}: {
  result: ReturnType<typeof computeEconomics>;
  changes: Change[];
  softwareWhy: CostChangeExplanation | null;
}) {
  if (result.status !== "complete") {
    return (
      <section className="rounded-2xl border border-negative-border bg-negative-tint p-5" aria-live="polite">
        <h2 className="text-[16px] font-semibold text-negative-700">Fix one thing to see results</h2>
        <ul className="mt-2 list-disc pl-5 text-[14px] text-negative-700">
          {result.issues.map((i) => (
            <li key={i.message}>{i.message}</li>
          ))}
        </ul>
      </section>
    );
  }
  const f = result.figures;
  const capacity = f.breakEven.shareOfCapacity;
  const row = (label: string, value: string, opts: { strong?: boolean; note?: string; tone?: string } = {}) => (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className={`text-[13.5px] ${opts.strong ? "font-semibold text-label-primary" : "text-label-secondary"}`}>
        {label}
        {opts.note && <span className="block text-[12px] font-normal text-label-tertiary">{opts.note}</span>}
      </dt>
      <dd className={`shrink-0 text-right tabular-nums ${opts.strong ? "text-[17px] font-semibold" : "text-[14px]"} ${opts.tone ?? "text-label-primary"}`}>{value}</dd>
    </div>
  );
  return (
    <section className="rounded-2xl border border-separator bg-surface p-5 shadow-card-1" aria-labelledby="economics-result-title">
      <h2 id="economics-result-title" data-heading="sans" className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">
        What these numbers give
      </h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4">
        <div>
          <dt className="text-[13px] text-label-tertiary">To open</dt>
          <dd className="mt-0.5 text-[22px] font-semibold leading-tight tabular-nums text-label-primary">{formatDollars(f.startup.totalCents)}</dd>
          <dd className="mt-0.5 text-[12.5px] leading-snug text-label-tertiary">
            {formatDollars(f.startup.oneTimeCents)} setup{f.startup.rampShortfallCents ? `, ${formatDollars(f.startup.rampShortfallCents)} while the caseload fills` : ""}
            {f.startup.reserveCents ? `, ${formatDollars(f.startup.reserveCents)} reserve` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-label-tertiary">Break-even</dt>
          <dd className="mt-0.5 text-[22px] font-semibold leading-tight tabular-nums text-label-primary">{f.breakEven.sessionsPerWeek === null ? "Not reached" : `${formatSessions(f.breakEven.sessionsPerWeek)} a week`}</dd>
          <dd className="mt-0.5 text-[12.5px] leading-snug text-label-tertiary">Held sessions that cover every cost{capacity !== null ? `, ${formatPercent(Math.min(capacity, 9.99))} of a full caseload` : ""}</dd>
        </div>
      </dl>

      <h3 className="mt-5 border-t border-separator pt-4 text-[14px] font-semibold text-label-primary">A year at full caseload</h3>
      <dl className="mt-1 divide-y divide-separator">
        {row("Billed", formatDollars(f.annual.billedCents), { note: "Every held session at its fee or allowed rate: not income" })}
        {f.annual.uncollectedCents > 0 && row("Never collected", `−${formatDollars(f.annual.uncollectedCents)}`)}
        {row("Collected", formatDollars(f.annual.collectedCents))}
        {f.annual.lateFeeCents > 0 && row("Late-cancellation fees", `+${formatDollars(f.annual.lateFeeCents)}`)}
        {row("Operating expenses", `−${formatDollars(f.annual.totalExpensesCents)}`, { note: f.annual.expenses.map((e) => e.label.toLowerCase()).join(", ") })}
        {row(f.annual.operatingProfitCents < 0 ? "Operating loss" : "Operating profit", formatDollars(f.annual.operatingProfitCents), { strong: true, tone: f.annual.operatingProfitCents < 0 ? "text-negative-700" : "text-label-primary", note: f.annual.operatingMargin !== null ? `${formatPercent(f.annual.operatingMargin)} of revenue` : undefined })}
      </dl>
      <p className="mt-2 text-[12.5px] leading-snug text-label-tertiary">
        Your own pay comes out of operating profit. Income tax, self-employment tax and any benefits you buy yourself are not computed here, so this is not take-home pay.
      </p>
      {f.annual.ownerTarget && (
        <p className={`mt-2 text-[14px] ${f.annual.ownerTarget.gapCents >= 0 ? "text-positive-700" : "text-caution-800"}`}>
          {f.annual.ownerTarget.gapCents >= 0
            ? `${formatDollars(f.annual.ownerTarget.gapCents)} above your income target, before tax`
            : `${formatDollars(-f.annual.ownerTarget.gapCents)} short of your income target, before tax`}
        </p>
      )}

      <div aria-live="polite" className="mt-4 min-h-[2.5rem] border-t border-separator pt-3">
        {changes.length > 0 ? (
          <p className="text-[13px] text-label-secondary">
            <span className="font-medium text-label-primary">Your last change: </span>
            {changes.map((c) => `${c.label} ${c.text}`).join(" · ")}
          </p>
        ) : (
          <p className="text-[13px] text-label-tertiary">Change a value to see what it moves.</p>
        )}
        {changes.length > 0 && softwareWhy && <SoftwareWhy why={softwareWhy} />}
      </div>

      {(result.examples.length > 0 || result.excluded.length > 0) && (
        <div className="mt-3 space-y-1 text-[13px] text-label-tertiary">
          {result.examples.length > 0 && (
            <p>
              <span className="font-medium text-caution-800">Still examples:</span>{" "}
              {result.examples.map((k) => ASSUMPTION_LABELS[k].toLowerCase()).join(", ")}.
            </p>
          )}
          {result.excluded.length > 0 && (
            <p>
              <span className="font-medium text-label-secondary">Not included:</span> {result.excluded.map((e) => e.label.toLowerCase()).join(", ")}.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** Why software moved: the products, their deltas and pricing basis. */
export function SoftwareWhy({ why }: { why: CostChangeExplanation }) {
  return (
    <details className="mt-2 text-[13px]">
      <summary className="cursor-pointer font-medium text-label-primary">Why software changed</summary>
      <p className="mt-1.5 text-label-secondary">{why.summary}</p>
      <ul className="mt-1.5 space-y-1">
        {why.lines.map((l) => (
          <li key={l.productSlug} className="flex justify-between gap-3 text-label-secondary">
            <span>
              {l.productName} <span className="text-label-tertiary">· {l.basisText}{l.priceCheckedOn ? `, price checked ${new Date(`${l.priceCheckedOn}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}` : ", price not yet checked by HeyPsych"}</span>
            </span>
            <span className="shrink-0 tabular-nums text-label-primary">
              {l.deltaCents === null ? "price unknown" : `${l.deltaCents >= 0 ? "+" : "−"}${formatDollars(Math.abs(l.deltaCents))}/mo`}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
