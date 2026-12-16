"use client";

/**
 * Beside the map: what is in focus. With nothing chosen, the futures worth
 * trying, grouped by what they change. With a branch open, that branch in
 * full (its figures, chart and parts, from the same sections the readable
 * plan uses). With a future chosen, the story of what it would do, read
 * from `explainChange`, and one way to apply it.
 */

import { Loader2, Plus, X } from "lucide-react";
import { formatDollars, formatSessions, type EconomicsAssumptions } from "@/domains/practice-economics";
import type { BranchId, BranchLeaf, PracticeAnswers, PracticeBranch, PracticeChange, PracticeSnapshot } from "@/domains/architect/plan";
import { shortWhatIf } from "@/domains/architect/plan";
import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";
import type { DerivedPracticeModel } from "@/domains/architect/services/practice-model";
import { ChangeStory } from "../ChangeStory";
import { KeyNumbers } from "../KeyNumbers";
import { CapacitySection, ModelNote, RunwaySection, StepsSection, ToolsSection, type SheetId } from "../PracticeView";
import type { WhatIfRow } from "../useWhatIfs";
import { BRANCH_STYLE, STATE_DOT } from "./branch-style";

const TONE = { better: "text-positive-700", worse: "text-negative-600", neutral: "text-label-secondary" } as const;

const GROUPS: { kinds: WhatIfRow["kind"][]; label: string }[] = [
  { kinds: ["payment"], label: "How you are paid" },
  { kinds: ["delivery", "service"], label: "How you see clients" },
  { kinds: ["team"], label: "Who works here" },
  { kinds: ["tools"], label: "Which tools" },
];

export function FuturesList({ rows, pending, selectedId, leadId, onSelect, filter }: { rows: WhatIfRow[]; pending: boolean; selectedId: string | null; leadId: string | null; onSelect: (id: string | null) => void; filter?: WhatIfRow["kind"][] }) {
  const shown = filter ? rows.filter((r) => filter.includes(r.kind)) : rows;
  const groups = GROUPS.map((g) => ({ ...g, rows: shown.filter((r) => g.kinds.includes(r.kind)) })).filter((g) => g.rows.length > 0);
  if (!groups.length) return pending ? <p className="flex items-center gap-2 text-[13.5px] text-label-tertiary"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Working out what each change would do…</p> : null;
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          {!filter && <h3 className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">{g.label}</h3>}
          <ul className="divide-y divide-separator border-y border-separator">
            {g.rows.map((row) => {
              const selected = row.id === selectedId;
              const [primary, secondary] = row.computed?.change.headline ?? [];
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    disabled={!row.computed}
                    aria-pressed={selected}
                    onClick={() => onSelect(selected ? null : row.id)}
                    className={`flex w-full items-start gap-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default ${selected ? "text-accent-700" : "text-label-primary hover:text-accent-700"}`}
                  >
                    <Plus aria-hidden className="mt-[3px] h-3.5 w-3.5 shrink-0 text-label-tertiary" />
                    <span className="min-w-0 flex-1">
                      {row.id === leadId && <span className="block text-[11px] font-semibold uppercase tracking-[0.07em] text-accent-600">Your question</span>}
                      <span className="block text-[15px] leading-snug">{shortWhatIf(row.id, row.phrase)}</span>
                      {secondary && <span className="mt-0.5 block text-[12.5px] text-label-tertiary">{secondary.text}</span>}
                    </span>
                    <span className={`shrink-0 pt-[1px] text-right text-[13px] tabular-nums ${primary ? TONE[primary.tone] : ""}`}>
                      {row.computed ? primary?.text : <Loader2 aria-label="Working it out" className="h-3.5 w-3.5 animate-spin text-label-quaternary" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Figures({ before, after }: { before: PracticeSnapshot; after: PracticeSnapshot }) {
  const fb = before.model.economics.status === "complete" ? before.model.economics.figures : null;
  const fa = after.model.economics.status === "complete" ? after.model.economics.figures : null;
  if (!fb || !fa) return null;
  const be = (v: number | null) => (v === null ? "never" : `${formatSessions(v)} a week`);
  const rows: [string, string, string][] = [
    ["A year, before tax", formatDollars(fb.annual.operatingProfitCents), formatDollars(fa.annual.operatingProfitCents)],
    ["Breaks even at", be(fb.breakEven.sessionsPerWeek), be(fa.breakEven.sessionsPerWeek)],
  ];
  const opening = after.project.profile.stage === "new" || after.project.profile.stage === undefined;
  if (fa.startup.totalCents > 0 || fb.startup.totalCents > 0) rows.push([opening ? "Cash to open" : "Cash needed", formatDollars(fb.startup.totalCents), formatDollars(fa.startup.totalCents)]);
  const sw = (x: PracticeSnapshot) => `${formatDollars(x.model.cost.knownMonthlyCents)} a month${x.model.cost.unknownCount + x.model.cost.quoteCount ? " + unpriced" : ""}`;
  rows.push(["Software", sw(before), sw(after)]);
  return (
    <table className="w-full text-[13.5px]">
      <thead>
        <tr className="text-[11.5px] uppercase tracking-[0.07em] text-label-tertiary">
          <th className="pb-1.5 text-left font-semibold" scope="col">
            <span className="sr-only">Figure</span>
          </th>
          <th className="pb-1.5 text-right font-semibold" scope="col">Now</th>
          <th className="pb-1.5 text-right font-semibold" scope="col">With it</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, b, a]) => (
          <tr key={label} className="border-t border-separator">
            <th scope="row" className="py-2 text-left font-normal text-label-secondary">
              {label}
            </th>
            <td className="py-2 text-right tabular-nums text-label-tertiary">{b}</td>
            <td className={`py-2 pl-3 text-right tabular-nums ${a !== b ? "font-semibold text-label-primary" : "text-label-secondary"}`}>{a}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FutureStory({ phrase, change, before, after, onApply, onCancel }: { phrase: string; change: PracticeChange; before: PracticeSnapshot; after: PracticeSnapshot; onApply: () => void; onCancel: () => void }) {
  return (
    <section aria-label={`What if you ${phrase}`} className="plan-story-in">
      <div className="flex items-start justify-between gap-3">
        <h2 data-heading="sans" className="text-[18px] font-semibold leading-snug text-label-primary">
          What if you {phrase}?
        </h2>
        <button type="button" onClick={onCancel} aria-label="Close" className="-mr-1.5 -mt-1 rounded-full p-1.5 text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-4">
        <Figures before={before} after={after} />
      </div>
      <div className="mt-5">
        <ChangeStory change={change} compact />
      </div>
      <div className="mt-5 flex items-center gap-2">
        <button type="button" onClick={onApply} className="rounded-full bg-label-primary px-5 py-2.5 text-[14px] font-medium text-white hover:bg-label-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Apply this change
        </button>
        <button type="button" onClick={onCancel} className="rounded-full px-3.5 py-2.5 text-[14px] text-label-secondary hover:text-label-primary">
          Cancel
        </button>
      </div>
    </section>
  );
}

function LeafList({ leaves, onOpenLeaf }: { leaves: BranchLeaf[]; onOpenLeaf: (leaf: BranchLeaf) => void }) {
  return (
    <ul className="divide-y divide-separator border-y border-separator">
      {leaves.map((leaf) => {
        const interactive = leaf.id.startsWith("tool:") || leaf.id.startsWith("work:");
        const body = (
          <>
            {leaf.state !== "fact" && <span aria-hidden className="mt-[7px] h-2 w-2 shrink-0 rounded-full" style={{ background: STATE_DOT[leaf.state] }} />}
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] text-label-primary">{leaf.label}</span>
              {leaf.value && <span className="block text-[12.5px] text-label-tertiary">{leaf.value}</span>}
            </span>
            {leaf.state === "open" && <span className="text-[12px] text-negative-600">not covered</span>}
            {leaf.state === "partial" && <span className="text-[12px] text-caution-700">in part</span>}
          </>
        );
        return (
          <li key={leaf.id}>
            {interactive ? (
              <button type="button" onClick={() => onOpenLeaf(leaf)} className="flex w-full items-start gap-3 py-2.5 text-left hover:bg-fill-quaternary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                {body}
              </button>
            ) : (
              <div className="flex items-start gap-3 py-2.5">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function BranchDetail({
  branch,
  profile,
  answers,
  model,
  toolsNote,
  rows,
  pending,
  selectedId,
  onSelect,
  onOpen,
  onOpenLeaf,
  onEconomics,
  onClose,
  previewing = false,
}: {
  previewing?: boolean;
  branch: PracticeBranch;
  profile: PracticeProfile;
  answers: PracticeAnswers;
  model: DerivedPracticeModel;
  toolsNote: string | null;
  rows: WhatIfRow[];
  pending: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onOpen: (sheet: SheetId) => void;
  onOpenLeaf: (leaf: BranchLeaf) => void;
  onEconomics: (next: EconomicsAssumptions) => void;
  onClose: () => void;
}) {
  const style = BRANCH_STYLE[branch.id];
  const Icon = style.icon;
  const futures = rows;
  return (
    <section aria-label={branch.title}>
      <div className="flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: style.tint, color: style.hue }}>
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <h2 data-heading="sans" className="text-[19px] font-semibold leading-tight text-label-primary">
            {branch.title}
          </h2>
          <span className="mt-0.5 block text-[13.5px] text-label-secondary">{branch.summary}</span>
        </span>
        <button type="button" onClick={onClose} aria-label="Back to the whole practice" className="-mr-1.5 rounded-full p-1.5 text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-6 space-y-8">
        {branch.id === "money" && (
          <>
            <CapacitySection answers={answers} ghost={null} showLabel={false} />
            <KeyNumbers model={model} onChange={onEconomics} onOpenModel={() => onOpen("numbers")} stacked disabled={previewing} />
            <LeafList leaves={branch.leaves.filter((l) => l.id.startsWith("work:"))} onOpenLeaf={onOpenLeaf} />
          </>
        )}
        {branch.id === "opening" && (
          <>
            <RunwaySection profile={profile} answers={answers} ghost={null} showLabel={false} />
            <StepsSection profile={profile} answers={answers} onOpen={onOpen} />
          </>
        )}
        {branch.id === "tools" && <ToolsSection profile={profile} answers={answers} ghost={null} onOpen={onOpen} toolsNote={toolsNote} showLabel={false} />}
        {(branch.id === "clients" || branch.id === "care" || branch.id === "team") && <LeafList leaves={branch.leaves} onOpenLeaf={onOpenLeaf} />}

        {futures.length > 0 && (
          <div>
            <h3 className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">What if you…</h3>
            <FuturesList rows={futures} pending={pending} selectedId={selectedId} leadId={null} onSelect={onSelect} filter={futures.map((f) => f.kind)} />
          </div>
        )}
        {branch.id === "money" && <ModelNote answers={answers} />}
      </div>
    </section>
  );
}

export function branchFutures(rows: WhatIfRow[], id: BranchId, of: (kind: WhatIfRow["kind"]) => BranchId): WhatIfRow[] {
  return rows.filter((r) => of(r.kind) === id);
}
