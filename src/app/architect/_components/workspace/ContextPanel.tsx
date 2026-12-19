"use client";

/**
 * The one panel beside the practice: what the practice is now and the first
 * thing still to decide (overview), one domain of it (what runs it, its
 * numbers, the changes it involves, the technology for its work), or a
 * change previewed across the practice (the figure it moves, the domains it
 * reaches, what it takes, what is not known), with the way to apply it,
 * compare it or leave the practice as it is. After a change is applied the
 * panel says so, with Undo.
 *
 * Presentation only: every figure and sentence arrives from the domain
 * (`previewSummary`, `consequenceView`, the economics engine).
 */

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronLeft, X } from "lucide-react";
import type { EntryId, PreviewSummary } from "@/domains/architect/plan";
import type { JourneyStageId } from "@/domains/architect/world/practice-map";
import type { WorldObjectId } from "@/domains/architect/world/object-registry";
import { InlineNumber } from "./InlineNumber";
import type { StageNumber } from "./stage-numbers";
import { STAGE_UI, type IconType } from "./stage-ui";

export interface DecisionItem {
  id: EntryId;
  label: string;
  icon: IconType;
  /** One consequence in words once worked out, or what the decision answers. */
  meta: string | null;
  /** Already decided for this practice. */
  done?: string;
}

export interface OverviewModel {
  eyebrow: string;
  figure: { label: string; value: string; note: string; /** One line, for a phone's resting sheet. */ short: string } | null;
  /** A sentence or two under the figure (what opening takes, what it costs to run). */
  lines: React.ReactNode[];
  /** "Built on example figures", or what is the visitor's own. */
  provenance: string;
  withheld: string | null;
  invalid: string | null;
  /** Everything still to decide, in the order a client meets it (the same list every domain counts). */
  unresolved: { stageId: JourneyStageId; text: string }[];
  /** The answer a decision gives that is not a figure (a tool for one part of the work, the work left to you). */
  answer?: React.ReactNode;
  decisions: DecisionItem[];
  more: DecisionItem[];
}

export interface DomainStation {
  id: WorldObjectId;
  name: string;
  state: { text: string; tone: string };
  tools: string;
  detail?: string;
  missing?: string;
  /** While a change is previewed: what it does to this function. */
  change?: string;
  changeable: boolean;
}

export interface OptionItem {
  id: string;
  label: string;
  note: string;
  current: boolean;
  ready: boolean;
  meta?: string;
}

export interface DomainModel {
  stageId: JourneyStageId;
  title: string;
  work: string;
  status: string;
  stations: DomainStation[];
  numbers: StageNumber[];
  options: { title: string; subtitle?: string; items: OptionItem[] } | null;
  guides: { label: string; href: string }[];
  /** While a change is previewed: what it does in this domain. */
  notes: string[];
}

export interface PreviewModel {
  id: string;
  summary: PreviewSummary;
  stale: boolean;
  withheld: boolean;
  /** This version has assumptions of its own to adjust (taking insurance). */
  editable: boolean;
}

export interface FunctionOption {
  slug: string;
  name: string;
  /** "$39 a month", "Price not published", "Quote required". */
  price: string;
  fit: string;
  note: string | null;
}

/** One function of the practice, with what does it now and every other way to cover it; each one previews first. */
export interface FunctionModel {
  objectId: WorldObjectId;
  stageId: JourneyStageId;
  name: string;
  description: string;
  state: { text: string; tone: string };
  inUse: { slug: string; name: string; price: string }[];
  options: FunctionOption[];
  /** Handled outside software or not needed, when the clinician has said so. */
  decided: "handled-elsewhere" | "not-needed" | null;
  /** Marking it handled outside software or not needed makes sense (it is software work). */
  canDecide: boolean;
}

export type PanelView =
  | { kind: "overview"; overview: OverviewModel }
  | { kind: "domain"; domain: DomainModel; preview: PreviewModel | null; selectedOption: string | null }
  | { kind: "preview"; preview: PreviewModel }
  | { kind: "function"; fn: FunctionModel };

export interface PanelActions {
  onDecide: (id: EntryId) => void;
  onSelectDomain: (id: JourneyStageId | null) => void;
  onOption: (id: string | null) => void;
  onChangeFunction: (id: WorldObjectId) => void;
  onEditNumber: (n: StageNumber, value: number | null) => void;
  onApply: () => void;
  onDiscard: () => void;
  onCompare: () => void;
  onCalculation: () => void;
  onEditAssumptions: () => void;
  onSetVisits: () => void;
  onBackToPreview: () => void;
  onUndo: () => void;
  onDismissApplied: () => void;
  /** The function view: back to its domain, and the changes it offers (each previews first). */
  onBackToDomain: () => void;
  onPreviewPick: (slug: string) => void;
  onPreviewRemove: (slug: string) => void;
  onPreviewDecision: (decision: "handled-elsewhere" | "not-needed" | "reopen") => void;
}

const eyebrow = "text-[12.5px] font-semibold uppercase tracking-[0.22em]";
const quietLink = "inline-flex min-h-[44px] lg:min-h-[36px] items-center gap-1.5 text-[15px] font-medium text-evergreen-800 underline decoration-evergreen-700/50 underline-offset-[5px] hover:decoration-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60 rounded";
const closeButton = "-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-label-primary hover:bg-fill-quaternary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50";

function Rule() {
  return <hr className="my-4 border-separator" />;
}

/** The heading a panel view opens on, focused when the view appears on the panel's own action (its control is gone). */
function useFocusHeading(focus: Focus) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { on, done } = focus;
  useEffect(() => {
    if (!on) return;
    ref.current?.focus({ preventScroll: true });
    done();
  }, [on, done]);
  return ref;
}

interface Focus {
  on: boolean;
  done: () => void;
}

// ============================================================================
// OVERVIEW
// ============================================================================

function DecisionRow({ d, onDecide, compact = false }: { d: DecisionItem; onDecide: (id: EntryId) => void; compact?: boolean }) {
  const Icon = d.icon;
  return (
    <li>
      <button type="button" onClick={() => onDecide(d.id)} className={`group -mx-3 flex ${compact ? "min-h-[48px] py-1" : "min-h-[52px] py-1.5"} w-[calc(100%+1.5rem)] items-center gap-3.5 rounded-[12px] px-3 text-left transition-colors hover:bg-ivory/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50`}>
        <Icon aria-hidden className="h-5 w-5 shrink-0 text-evergreen-800" strokeWidth={1.6} />
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold leading-snug text-label-primary ${compact ? "text-[15.5px]" : "text-[16px]"}`}>{d.label}</span>
          {(d.done || d.meta) && <span className={`block leading-snug text-label-secondary ${compact ? "text-[13.5px]" : "mt-0.5 text-[14px]"}`}>{d.done ?? d.meta}</span>}
        </span>
        <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5" />
      </button>
    </li>
  );
}

function DecisionList({ o, a, compact = false }: { o: OverviewModel; a: PanelActions; compact?: boolean }) {
  const [more, setMore] = useState(false);
  const moreId = useId();
  return (
    <>
      <ul className="mt-1.5">
        {o.decisions.map((d) => (
          <DecisionRow key={d.id} d={d} onDecide={a.onDecide} compact={compact} />
        ))}
      </ul>
      {o.more.length > 0 && (
        <>
          <button type="button" aria-expanded={more} aria-controls={moreId} onClick={() => setMore((m) => !m)} className={`${quietLink} mt-1 no-underline hover:underline`}>
            {more ? "Fewer decisions" : "More decisions"}
            <ChevronDown aria-hidden className={`h-4 w-4 transition-transform ${more ? "rotate-180" : ""}`} />
          </button>
          <ul id={moreId} hidden={!more} className="mt-1">
            {o.more.map((d) => (
              <DecisionRow key={d.id} d={d} onDecide={a.onDecide} compact={compact} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** Phones: the practice's figure in one line, the three decisions in the resting sheet's first view, the rest below. */
function SheetOverview({ o, a, focus }: { o: OverviewModel; a: PanelActions; focus: Focus }) {
  const heading = useFocusHeading(focus);
  return (
    <div>
      {o.figure && !o.withheld && !o.invalid ? (
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h2 ref={heading} tabIndex={-1} data-heading="sans" className="text-[15px] font-semibold text-label-primary focus:outline-none">
              {o.figure.label}
            </h2>
            <p className="font-display text-[28px] font-semibold leading-none tracking-[-0.02em] text-label-primary tabular-nums">{o.figure.value}</p>
          </div>
          <p className="mt-0.5 text-[13px] leading-snug text-label-secondary">{o.figure.short}</p>
        </div>
      ) : (
        <div>
          <h2 ref={heading} tabIndex={-1} className="font-display text-[22px] font-semibold leading-tight text-label-primary focus:outline-none">
            {o.withheld ? "Your visits and fees decide its money" : "These numbers do not describe a working practice yet"}
          </h2>
          <button type="button" onClick={o.withheld ? a.onSetVisits : a.onEditAssumptions} className="mt-2 min-h-[44px] rounded-full bg-evergreen-800 px-4 text-[14.5px] font-semibold text-white hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
            {o.withheld ? "Set visits and fees" : "Fix the numbers"}
          </button>
        </div>
      )}
      {/* The answer to the question the practice was opened for (a tool to replace, the work tools leave) comes first. */}
      {o.answer && (
        <>
          <Rule />
          {o.answer}
          <Rule />
        </>
      )}
      <h3 className={`${o.answer ? "" : "mt-3 "}text-[12.5px] font-semibold uppercase tracking-[0.14em] text-label-secondary`}>Decisions for this practice</h3>
      <DecisionList o={o} a={a} compact />
      {o.unresolved.length > 0 && (
        <>
          <Rule />
          <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-label-secondary">Still to decide</h3>
          <ul className="mt-1">
            {o.unresolved.map((u) => (
              <li key={`${u.stageId}:${u.text}`}>
                <button type="button" onClick={() => a.onSelectDomain(u.stageId)} className="group -mx-3 flex min-h-[48px] w-[calc(100%+1.5rem)] items-center gap-3 rounded-[12px] px-3 py-1.5 text-left hover:bg-ivory/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                  <span className="min-w-0 flex-1 text-[15px] leading-snug">
                    <span className="font-semibold text-label-primary">{STAGE_UI[u.stageId].title}</span>
                    <span className="text-label-secondary"> · {u.text}</span>
                  </span>
                  <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {(o.lines.length > 0 || o.withheld || o.invalid) && (
        <>
          <Rule />
          {o.withheld && <p className="text-[14.5px] leading-relaxed text-label-secondary">{o.withheld}</p>}
          {o.invalid && <p className="text-[14.5px] leading-relaxed text-label-secondary">{o.invalid}</p>}
          <div className="space-y-1.5 text-[15px] leading-relaxed text-label-primary">
            {o.lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        </>
      )}
      <p className="mt-3 text-[13.5px] leading-snug text-label-secondary">
        {o.provenance}{" "}
        <button type="button" onClick={a.onCalculation} className="min-h-[44px] font-medium text-evergreen-800 underline decoration-evergreen-700/50 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60">
          See the calculation
        </button>
      </p>
    </div>
  );
}

function Overview({ o, a, sheet, focus }: { o: OverviewModel; a: PanelActions; sheet: boolean; focus: Focus }) {
  const heading = useFocusHeading(focus);
  if (sheet) return <SheetOverview o={o} a={a} focus={focus} />;
  return (
    <div>
      <p className={`${eyebrow} text-evergreen-800`}>{o.eyebrow}</p>
      {o.withheld ? (
        <>
          <h2 ref={heading} tabIndex={-1} className="mt-3 font-display text-[28px] font-semibold leading-tight tracking-[-0.015em] text-label-primary focus:outline-none">
            Your visits and fees decide its money
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">{o.withheld}</p>
          <button type="button" onClick={a.onSetVisits} className="mt-4 min-h-[48px] rounded-full bg-evergreen-800 px-5 text-[15px] font-semibold text-white hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
            Set visits and fees
          </button>
        </>
      ) : o.invalid ? (
        <>
          <h2 ref={heading} tabIndex={-1} className="mt-3 font-display text-[28px] font-semibold leading-tight text-label-primary focus:outline-none">
            These numbers do not describe a working practice yet
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">{o.invalid}</p>
          <button type="button" onClick={a.onEditAssumptions} className={quietLink}>
            Fix the numbers
          </button>
        </>
      ) : o.figure ? (
        <>
          <h2 ref={heading} tabIndex={-1} data-heading="sans" className="mt-2.5 text-[15px] font-medium text-label-secondary focus:outline-none">
            {o.figure.label}
          </h2>
          <p className="mt-1 font-display text-[44px] font-semibold leading-none tracking-[-0.02em] text-label-primary tabular-nums sm:text-[48px]">{o.figure.value}</p>
          <p className="mt-2.5 text-[15px] leading-snug text-label-secondary">{o.figure.note}</p>
        </>
      ) : null}
      {o.lines.length > 0 && (
        <div className="mt-3 space-y-1.5 text-[15px] leading-relaxed text-label-primary">
          {o.lines.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      )}
      <p className="mt-3 text-[13.5px] leading-snug text-label-secondary">
        {o.provenance}{" "}
        <button type="button" onClick={a.onCalculation} className="font-medium text-evergreen-800 underline decoration-evergreen-700/50 underline-offset-4 hover:decoration-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60">
          See the calculation
        </button>
      </p>

      {o.answer && (
        <>
          <Rule />
          {o.answer}
        </>
      )}

      {o.unresolved.length > 0 && (
        <>
          <Rule />
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">Still to decide</h3>
          <ul className="mt-1.5">
            {o.unresolved.map((u) => {
              const Icon = STAGE_UI[u.stageId].icon;
              return (
                <li key={`${u.stageId}:${u.text}`}>
                  <button type="button" onClick={() => a.onSelectDomain(u.stageId)} className="group -mx-3 flex min-h-[52px] w-[calc(100%+1.5rem)] items-center gap-3.5 rounded-[12px] px-3 py-2 text-left hover:bg-ivory/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                    <Icon aria-hidden className="h-5 w-5 shrink-0 text-caution-800" strokeWidth={1.6} />
                    <span className="min-w-0 flex-1 text-[15px] leading-snug">
                      <span className="font-semibold text-label-primary">{STAGE_UI[u.stageId].title}</span>
                      <span className="text-label-secondary"> · {u.text}</span>
                    </span>
                    <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Rule />
      <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">Decisions for this practice</h3>
      <DecisionList o={o} a={a} />
      <div className="h-1" />
    </div>
  );
}

// ============================================================================
// ONE DOMAIN
// ============================================================================

function Options({ title, subtitle, items, selected, onSelect }: { title: string; subtitle?: string; items: OptionItem[]; selected: string | null; onSelect: (id: string | null) => void }) {
  return (
    <div>
      <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">{title}</h3>
      {subtitle && <p className="mt-1 text-[13.5px] leading-snug text-label-secondary">{subtitle}</p>}
      <div role="radiogroup" aria-label={title} className="mt-2.5 grid gap-2">
        {items.map((o) => {
          const on = o.current ? selected === null : selected === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-disabled={!o.current && !o.ready ? true : undefined}
              onClick={() => (o.current ? onSelect(null) : o.ready ? onSelect(o.id) : undefined)}
              className={`flex min-h-[52px] items-start gap-3 rounded-[14px] px-3.5 py-3 text-left transition-[background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 ${
                on ? (o.current ? "bg-evergreen-50 ring-2 ring-evergreen-700" : "bg-terracotta-50 ring-2 ring-terracotta-500") : "bg-white ring-1 ring-separator hover:ring-evergreen-300"
              } ${!o.current && !o.ready ? "cursor-wait opacity-60" : ""}`}
            >
              <span aria-hidden className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ring-2 ${on ? (o.current ? "bg-evergreen-700 ring-evergreen-700" : "bg-terracotta-500 ring-terracotta-500") : "ring-label-quaternary"}`}>
                {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold leading-tight text-label-primary">{o.label}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-label-secondary">{o.current ? `${o.note} · now` : o.meta ? `${o.note} · ${o.meta}` : o.note}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Domain({ d, preview, selectedOption, a, focus }: { d: DomainModel; preview: PreviewModel | null; selectedOption: string | null; a: PanelActions; focus: Focus }) {
  const heading = useFocusHeading(focus);
  const ui = STAGE_UI[d.stageId];
  const Icon = ui.icon;
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {preview ? (
            <button type="button" onClick={a.onBackToPreview} className={`${eyebrow} -ml-1 inline-flex min-h-[32px] items-center gap-1 rounded text-terracotta-700 hover:text-terracotta-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60`}>
              <ChevronLeft aria-hidden className="h-4 w-4" /> Preview: {preview.summary.title}
            </button>
          ) : (
            <p className={`${eyebrow} flex items-center gap-2 text-evergreen-800`}>
              <Icon aria-hidden className="h-4 w-4" strokeWidth={1.8} /> {d.status}
            </p>
          )}
          <h2 ref={heading} tabIndex={-1} className="mt-2 font-display text-[34px] font-semibold leading-[1.05] tracking-[-0.018em] text-label-primary focus:outline-none sm:text-[38px]">
            {d.title}
          </h2>
          <p className="mt-1.5 text-[16px] leading-snug text-label-secondary">{d.work}</p>
        </div>
        {!preview && (
          <button type="button" onClick={() => a.onSelectDomain(null)} aria-label={`Close ${d.title}`} className={closeButton}>
            <X aria-hidden className="h-5 w-5" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {preview && (
        <div className="mt-4 rounded-[14px] bg-terracotta-50 px-4 py-3 ring-1 ring-terracotta-200">
          <p className="text-[14px] font-semibold text-terracotta-800">{d.notes.length ? `With ${preview.summary.title.toLowerCase()}` : `${preview.summary.title} leaves ${d.title} as it is`}</p>
          {d.notes.length > 0 && (
            <ul className="mt-1 space-y-0.5 text-[14.5px] leading-snug text-label-primary">
              {d.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Rule />
      <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">{preview ? "What runs it, with the change" : "What runs it"}</h3>
      <ul className="mt-1 divide-y divide-separator">
        {d.stations.map((s) => (
          <li key={s.id} className="flex items-start gap-3 py-3">
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-[15.5px] font-semibold text-label-primary">{s.name}</span>
                <span className={`text-[13.5px] font-medium ${s.state.tone}`}>{s.state.text}</span>
              </span>
              {s.tools && <span className="mt-0.5 block text-[14px] text-label-secondary">{s.tools}</span>}
              {s.detail && <span className="mt-0.5 block text-[13.5px] leading-snug text-label-secondary">{s.detail}</span>}
              {s.missing && <span className="mt-0.5 block text-[13.5px] leading-snug text-caution-800">{s.missing}</span>}
              {s.change && <span className="mt-1 block text-[14px] font-medium leading-snug text-terracotta-800">{s.change}</span>}
            </span>
            {s.changeable && !preview && (
              <button type="button" onClick={() => a.onChangeFunction(s.id)} className="min-h-[44px] shrink-0 rounded-full px-3.5 text-[14px] font-medium text-evergreen-800 ring-1 ring-separator hover:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                {s.state.text === "Not decided" ? "Choose" : "Change"}
                <span className="sr-only"> the tool for {s.name.toLowerCase()}</span>
              </button>
            )}
          </li>
        ))}
      </ul>

      {!preview && d.numbers.length > 0 && (
        <>
          <Rule />
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">Its numbers</h3>
          <div className="mt-1 divide-y divide-separator">
            {d.numbers.map((n) => (
              <InlineNumber key={n.path} label={n.label} value={n.value} unit={n.unit} per={n.per} nullable={n.nullable} max={n.max} integer={n.integer} entered={n.entered} onCommit={(v) => a.onEditNumber(n, v)} />
            ))}
          </div>
        </>
      )}

      {!preview && d.options && d.options.items.length > 1 && (
        <>
          <Rule />
          <Options title={d.options.title} subtitle={d.options.subtitle} items={d.options.items} selected={selectedOption} onSelect={a.onOption} />
        </>
      )}

      {!preview && d.guides.length > 0 && (
        <>
          <Rule />
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">Technology for this work</h3>
          <ul className="mt-1">
            {d.guides.map((g) => (
              <li key={g.href}>
                <a href={g.href} className={quietLink}>
                  {g.label}
                  <ArrowUpRight aria-hidden className="h-4 w-4" />
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// ============================================================================
// ONE FUNCTION: WHAT DOES IT, AND THE OTHER WAYS TO COVER IT
// ============================================================================

function FunctionView({ f, a, focus }: { f: FunctionModel; a: PanelActions; focus: Focus }) {
  const heading = useFocusHeading(focus);
  const [all, setAll] = useState(false);
  const shown = all ? f.options : f.options.slice(0, 4);
  const row = "flex min-h-[52px] w-full items-center gap-3 rounded-[14px] bg-white px-3.5 py-2.5 text-left ring-1 ring-separator transition-[box-shadow] hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50";
  return (
    <div>
      <button type="button" onClick={a.onBackToDomain} className={`${eyebrow} -ml-1 inline-flex min-h-[44px] items-center gap-1 rounded text-evergreen-800 hover:text-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60`}>
        <ChevronLeft aria-hidden className="h-4 w-4" /> {STAGE_UI[f.stageId].title}
      </button>
      <h2 ref={heading} tabIndex={-1} className="mt-1 font-display text-[32px] font-semibold leading-[1.05] tracking-[-0.018em] text-label-primary focus:outline-none">
        {f.name}
      </h2>
      <p className="mt-1.5 text-[16px] leading-snug text-label-secondary">{f.description}</p>
      <p className={`mt-1.5 text-[14.5px] font-medium ${f.state.tone}`}>{f.state.text}</p>

      <Rule />
      <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">In use</h3>
      {f.inUse.length ? (
        <ul className="mt-1 divide-y divide-separator">
          {f.inUse.map((t) => (
            <li key={t.slug} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold text-label-primary">{t.name}</span>
                <span className="block text-[14px] text-label-secondary">{t.price}</span>
              </span>
              <button type="button" onClick={() => a.onPreviewRemove(t.slug)} className="min-h-[44px] shrink-0 rounded-full px-4 text-[14.5px] font-medium text-evergreen-800 ring-1 ring-separator hover:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                Remove<span className="sr-only"> {t.name} from {f.name.toLowerCase()}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-[15px] text-label-secondary">{f.decided === "handled-elsewhere" ? "Handled outside software." : f.decided === "not-needed" ? "Marked not needed." : "No tool does this yet."}</p>
      )}

      <Rule />
      <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">Other tools for this work</h3>
      {f.options.length ? (
        <>
          <p className="mt-1 text-[13.5px] leading-snug text-label-secondary">Each is previewed across the whole practice before anything changes. Ordered by how well it fits; no vendor pays to appear here.</p>
          <ul className="mt-2.5 grid gap-2">
            {shown.map((o) => (
              <li key={o.slug}>
                <button type="button" onClick={() => a.onPreviewPick(o.slug)} className={row}>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="text-[16px] font-semibold text-label-primary">{o.name}</span>
                      <span className="text-[14.5px] tabular-nums text-label-secondary">{o.price}</span>
                    </span>
                    <span className="mt-0.5 block text-[14px] leading-snug text-label-secondary">
                      {o.fit}
                      {o.note ? ` · ${o.note}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-[14.5px] font-semibold text-evergreen-800">Preview</span>
                </button>
              </li>
            ))}
          </ul>
          {f.options.length > 4 && (
            <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className={`${quietLink} mt-1 no-underline hover:underline`}>
              {all ? "Fewer tools" : `All ${f.options.length} tools`}
              <ChevronDown aria-hidden className={`h-4 w-4 transition-transform ${all ? "rotate-180" : ""}`} />
            </button>
          )}
        </>
      ) : (
        <p className="mt-1.5 text-[15px] text-label-secondary">No other product in HeyPsych’s catalog does this for a practice like this one.</p>
      )}

      {f.canDecide && (
        <>
          <Rule />
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">Without software</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {f.decided ? (
              <button type="button" onClick={() => a.onPreviewDecision("reopen")} className="min-h-[44px] rounded-full px-4 text-[14.5px] font-medium text-evergreen-800 ring-1 ring-separator hover:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                Decide it again
              </button>
            ) : (
              <>
                <button type="button" onClick={() => a.onPreviewDecision("handled-elsewhere")} className="min-h-[44px] rounded-full px-4 text-[14.5px] font-medium text-evergreen-800 ring-1 ring-separator hover:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                  Handled outside software
                </button>
                <button type="button" onClick={() => a.onPreviewDecision("not-needed")} className="min-h-[44px] rounded-full px-4 text-[14.5px] font-medium text-evergreen-800 ring-1 ring-separator hover:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                  Not needed
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// A CHANGE, PREVIEWED
// ============================================================================

function Figure({ p, compact = false }: { p: PreviewModel; compact?: boolean }) {
  const f = p.summary.figure;
  if (p.withheld || !f) return null;
  const tone = f.tone === "worse" ? "text-terracotta-700" : f.tone === "better" ? "text-evergreen-800" : "text-label-secondary";
  return (
    <div>
      <p className={compact ? "flex flex-wrap items-baseline gap-x-1.5 text-[14px] leading-tight text-label-primary" : "text-[15px] text-label-primary"}>
        {f.label}
        <span className={compact ? "text-[12.5px] text-label-secondary" : "text-label-secondary"}> · {compact ? f.basis.replace("your own pay", "your pay") : f.basis}</span>
      </p>
      <div className="@container">
      <p className={`mt-1.5 flex flex-nowrap items-baseline gap-x-[0.3em] whitespace-nowrap font-display font-semibold leading-none tracking-[-0.02em] tabular-nums ${compact ? "text-[clamp(1.5rem,9.4cqw,2rem)]" : "text-[clamp(1.4rem,8.8cqw,2.9rem)]"}`}>
        <span className="text-label-primary">{f.now}</span>
        <span aria-hidden className="font-sans text-[0.7em] font-normal text-label-primary">→</span>
        <span className="sr-only"> to </span>
        <span className={f.next === "Not known" ? "text-label-secondary" : "text-evergreen-800"}>{f.next}</span>
      </p>
      </div>
      {f.delta && <p className={`font-semibold ${tone} ${compact ? "mt-1 text-[15px]" : "mt-1.5 text-[17px]"}`}>{f.delta}</p>}
      {p.summary.opening && !compact && <p className="mt-1.5 text-[14.5px] text-label-secondary">{p.summary.opening}</p>}
    </div>
  );
}

function Preview({ p, a, sheet, focus }: { p: PreviewModel; a: PanelActions; sheet: boolean; focus: Focus }) {
  const heading = useFocusHeading(focus);
  const [rowsOpen, setRowsOpen] = useState(false);
  const rowsId = useId();
  const rowsRef = useRef<HTMLDivElement>(null);
  // Phones: opening the workflow changes brings them into view in the sheet, above its footer.
  useEffect(() => {
    if (!rowsOpen || !sheet) return;
    const el = rowsRef.current;
    const scroller = el?.closest<HTMLElement>("[data-sheet-scroller]");
    if (!el || !scroller) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 8;
    scroller.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
  }, [rowsOpen, sheet]);
  // Phones: on a short screen the change's figure (its answer) stays in view above the sheet's footer;
  // the title may scroll under the top. Kept until the visitor scrolls the sheet themselves.
  const figureRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sheet) return;
    const fig = figureRef.current;
    const foot = footerRef.current;
    const scroller = fig?.closest<HTMLElement>("[data-sheet-scroller]");
    if (!fig || !foot || !scroller) return;
    let touched = false;
    const stop = () => {
      touched = true;
    };
    const fit = () => {
      if (touched) return;
      const over = fig.getBoundingClientRect().bottom - foot.getBoundingClientRect().top + 4;
      if (over > 0) scroller.scrollTop += over;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(scroller);
    scroller.addEventListener("touchstart", stop, { passive: true });
    scroller.addEventListener("wheel", stop, { passive: true });
    return () => {
      ro.disconnect();
      scroller.removeEventListener("touchstart", stop);
      scroller.removeEventListener("wheel", stop);
    };
  }, [sheet, p.id]);
  const s = p.summary;
  const rows = (
    <ul className="space-y-2.5">
      {s.rows.length ? (
        s.rows.map((r) => {
          const Icon = STAGE_UI[r.stageId].icon;
          return (
            <li key={r.stageId} className="grid grid-cols-[22px_minmax(84px,auto)_1fr] items-start gap-x-3.5">
              <Icon aria-hidden className="mt-0.5 h-[20px] w-[20px] text-label-primary" strokeWidth={1.5} />
              <span className="text-[16px] font-semibold text-label-primary">{STAGE_UI[r.stageId].title}</span>
              <span className="text-[15.5px] leading-snug text-label-primary">{r.text}</span>
            </li>
          );
        })
      ) : (
        <li className="text-[15px] text-label-secondary">No domain of the practice changes.</li>
      )}
    </ul>
  );
  const notes = (
    <div className="space-y-1 text-[13.5px] leading-snug text-label-secondary">
      {s.finding && <p className="font-medium text-label-primary">{s.finding}</p>}
      {s.work.length > 0 && <p>To set up: {s.work.join(", ")}.</p>}
      {s.uncertain && <p>{s.uncertain}</p>}
    </div>
  );
  const links = (
    <p className="flex flex-wrap gap-x-6">
      {p.editable && (
        <button type="button" onClick={a.onEditAssumptions} className={quietLink}>
          Edit assumptions <ArrowUpRight aria-hidden className="h-4 w-4" />
        </button>
      )}
      <button type="button" onClick={a.onCalculation} className={quietLink}>
        See the calculation
      </button>
      <button type="button" onClick={a.onCompare} className={quietLink}>
        Compare
      </button>
    </p>
  );
  const apply = (
    <button type="button" onClick={a.onApply} disabled={p.stale} className={`w-full rounded-[12px] bg-evergreen-900 px-6 font-display font-medium ${sheet ? "min-h-[48px] text-[19px]" : "min-h-[54px] text-[21px]"} text-white shadow-[0_6px_16px_rgba(17,47,35,0.22)] transition-colors hover:bg-evergreen-950 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 disabled:opacity-60`}>
      {p.stale ? "Working it out…" : "Apply change"}
    </button>
  );
  const discard = (
    <button type="button" onClick={a.onDiscard} className="min-h-[44px] rounded-[12px] px-4 text-[17px] font-semibold text-evergreen-800 hover:bg-ivory focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
      Discard
    </button>
  );

  const rule = sheet ? <hr className="my-2 border-separator" /> : <Rule />;
  return (
    <div data-preview>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className={`${eyebrow} text-terracotta-700`}>Preview</p>
          <h2 ref={heading} tabIndex={-1} className={`font-display font-semibold leading-[1.04] tracking-[-0.02em] text-label-primary focus:outline-none ${sheet ? "mt-0.5 text-[26px]" : "mt-1.5 text-[clamp(2rem,1.5rem+1.2vw,2.6rem)]"}`}>
            {s.title}
          </h2>
          {s.assumption && <p className={`leading-snug text-label-secondary ${sheet ? "mt-1 text-[15px]" : "mt-1.5 text-[17px]"}`}>{s.assumption}</p>}
        </div>
        <button type="button" onClick={a.onDiscard} aria-label="Close the preview" className={closeButton}>
          <X aria-hidden className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>
      {rule}
      <div ref={figureRef}>
        {p.withheld ? (
          <div>
            <p className="text-[15px] text-label-secondary">The money is shown once you set your own visits and fees.</p>
            <button type="button" onClick={a.onSetVisits} className="mt-3 min-h-[44px] rounded-full bg-evergreen-800 px-4 text-[14.5px] font-semibold text-white hover:bg-evergreen-900">
              Set visits and fees
            </button>
          </div>
        ) : (
          <Figure p={p} compact={sheet} />
        )}
      </div>
      {rule}
      {sheet ? (
        <>
          <div ref={rowsRef} id={rowsId} hidden={!rowsOpen} className="pb-3">
            {s.opening && <p className="mb-3 text-[14px] text-label-secondary">{s.opening}</p>}
            {rows}
            <div className="mt-3">{notes}</div>
            <div className="mt-1">{links}</div>
          </div>
          {/* The footer: the workflow changes and the decision, never cut by the sheet's edge. */}
          <div ref={footerRef} className="sticky -bottom-[calc(12px+env(safe-area-inset-bottom))] -mx-5 px-5 pb-[calc(12px+env(safe-area-inset-bottom))] pt-1 sm:-mx-7 sm:px-7" style={{ background: "linear-gradient(to bottom, rgba(251,249,244,0), var(--color-paper) 10px)" }}>
          <button type="button" aria-expanded={rowsOpen} aria-controls={rowsId} onClick={() => setRowsOpen((o) => !o)} className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 rounded">
            {/* The amber dot is the phone's legend: these are the domains lit on the model. */}
            <span className="flex items-center gap-2.5 font-display text-[19px] font-semibold tracking-[-0.01em] text-label-primary">
              {s.rows.length > 0 && <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#C98A3D]" />}
              {s.rows.length === 1 ? "1 workflow change" : `${s.rows.length} workflow changes`}
              <span className="sr-only"> ({s.legend.toLowerCase()}, marked in amber on the practice)</span>
            </span>
            <ChevronDown aria-hidden className={`h-6 w-6 text-label-primary transition-transform duration-200 ${rowsOpen ? "rotate-180" : ""}`} strokeWidth={1.6} />
          </button>
            {rule}
            <div className="grid grid-cols-[auto_1fr] items-center gap-3">
              {discard}
              {apply}
            </div>
          </div>
        </>
      ) : (
        <>
          <h3 className="font-display text-[25px] font-semibold leading-tight tracking-[-0.012em] text-label-primary">What changes</h3>
          <div className="mt-3">{rows}</div>
          {(s.finding || s.work.length > 0 || s.uncertain) && <div className="mt-3">{notes}</div>}
          <div className="mt-1.5">{links}</div>
          {/* In the page's flow: on a short screen the page scrolls to it; nothing sits over the change's rows. */}
          <div className="mt-4">
            {apply}
            <div className="mt-1 flex justify-center">{discard}</div>
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// THE PANEL
// ============================================================================

export function ContextPanel({
  view,
  actions,
  applied,
  sheet = false,
  focusHeading,
  onFocused,
}: {
  view: PanelView;
  actions: PanelActions;
  /** The change just applied, with the way back. */
  applied: { phrase: string } | null;
  /** Inside the phone sheet: the preview's rows fold, its actions sit side by side. */
  sheet?: boolean;
  /** The view appeared on the panel's own action: its heading takes focus, then `onFocused`. */
  focusHeading: boolean;
  onFocused: () => void;
}) {
  const focus = { on: focusHeading, done: onFocused };
  return (
    <div>
      {applied && !sheet && (
        <div role="status" className="hp-panel-in mb-5 flex items-center justify-between gap-3 rounded-[14px] bg-evergreen-900 py-2.5 pl-4 pr-2 text-[14.5px] text-white">
          <p className="min-w-0 leading-snug">
            You {applied.phrase}. <span className="text-white/75">Everything has been worked out again.</span>
          </p>
          <span className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={actions.onUndo} className="min-h-[44px] rounded-full bg-white/12 px-4 font-semibold text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Undo
            </button>
            <button type="button" onClick={actions.onDismissApplied} aria-label="Dismiss" className="flex h-11 w-11 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <X aria-hidden className="h-4 w-4" />
            </button>
          </span>
        </div>
      )}
      {view.kind === "overview" && <Overview o={view.overview} a={actions} sheet={sheet} focus={focus} />}
      {view.kind === "domain" && <Domain d={view.domain} preview={view.preview} selectedOption={view.selectedOption} a={actions} focus={focus} />}
      {view.kind === "preview" && <Preview p={view.preview} a={actions} sheet={sheet} focus={focus} />}
      {view.kind === "function" && <FunctionView f={view.fn} a={actions} focus={focus} />}
    </div>
  );
}
