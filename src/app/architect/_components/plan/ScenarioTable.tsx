"use client";

/**
 * The practice as planned beside the versions of it being considered, in
 * the terms its books would use. A table because this is a deliberate,
 * detailed comparison; on a phone, the plan against one scenario at a time.
 * Every value comes from `compareScenarios`.
 */

import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { GROUP_TITLES, differs, type ComparisonRow, type RowGroup } from "@/domains/architect/plan";

export interface ScenarioHead {
  id: string;
  /** Short name for the column ("If the caseload fills more slowly"). */
  name: string;
  /** Whether this column is the practice as it stands. */
  isBase: boolean;
  /** Being worked out again after a change; its figures are the previous ones. */
  stale?: boolean;
}

// What opening takes and the first year lead; the year at a full caseload is context after them.
const GROUP_ORDER: RowGroup[] = ["choice", "start", "year", "capacity", "tools"];

/** A scenario's value that is the same as the plan's recedes, so what differs stands out. */
function same(row: ComparisonRow, i: number): boolean {
  return i > 0 && row.values[i] === row.values[0];
}

function tone(row: ComparisonRow, base: number | null, value: number | null): string {
  if (row.higherIsBetter === null || !differs(base, value) || base === null || value === null) return "";
  const better = row.higherIsBetter ? value > base : value < base;
  return better ? "text-positive-700" : "text-negative-600";
}

export function ScenarioTable({
  heads,
  rows,
  onRemove,
  onUse,
  onAdd,
  canAdd,
}: {
  heads: ScenarioHead[];
  rows: ComparisonRow[];
  onRemove: (id: string) => void;
  onUse: (id: string) => void;
  onAdd: () => void;
  canAdd: boolean;
}) {
  // On a phone one version shows at a time: the one chosen, else the newest.
  const [chosen, setChosen] = useState<string | null>(null);
  const ids = heads.map((h) => h.id).join("|");
  const [known, setKnown] = useState(ids);
  if (known !== ids) {
    const before = known.split("|");
    const added = heads.find((h) => !before.includes(h.id));
    setKnown(ids);
    if (added) setChosen(added.id);
  }
  const picked = heads.findIndex((h) => h.id === chosen);
  const col = picked > 0 ? picked : heads.length - 1;
  const setMobileCol = (k: number) => setChosen(heads[k]?.id ?? null);
  // When comparing, rows that read the same in every column step aside (the anchors stay), so what differs stands out.
  const [everyRow, setEveryRow] = useState(false);
  const comparing = heads.length > 1;
  const rowDiffers = (r: ComparisonRow) => r.values.some((v, i) => i > 0 && v !== r.values[0]);
  const visible = comparing && !everyRow ? rows.filter((r) => r.emphasis || r.group === "choice" || r.id === "not-entered" || rowDiffers(r)) : rows;
  const hiddenCount = rows.length - visible.length;
  const groups = GROUP_ORDER.map((g) => ({ g, rows: visible.filter((r) => r.group === g) })).filter((x) => x.rows.length > 0);
  const toggle =
    comparing && (hiddenCount > 0 || everyRow) ? (
      <button type="button" onClick={() => setEveryRow((v) => !v)} className="mt-4 text-[13.5px] font-medium text-accent-700 underline decoration-accent-border underline-offset-4 hover:decoration-accent print:hidden">
        {everyRow ? "Show only what differs" : `Show all ${rows.length} rows (${hiddenCount} read the same in every column)`}
      </button>
    ) : null;

  return (
    <div>
      {/* Desktop and tablet: every scenario side by side. */}
      <div className="hidden md:block print:block">
        <table className="w-full table-fixed text-[14.5px]">
          <colgroup>
            <col className="w-[34%]" />
            {heads.map((h) => (
              <col key={h.id} />
            ))}
          </colgroup>
          <thead>
            <tr className="align-bottom">
              <th scope="col" className="pb-3 text-left">
                <span className="sr-only">Figure</span>
                {canAdd && (
                  <button type="button" onClick={onAdd} className="inline-flex items-center gap-1.5 rounded-full border border-separator bg-white px-3 py-1.5 text-[13px] font-medium text-label-primary hover:border-label-tertiary print:hidden">
                    <Plus className="h-3.5 w-3.5" /> Compare another
                  </button>
                )}
              </th>
              {heads.map((h) => (
                <th key={h.id} scope="col" className="px-3 pb-3 text-right align-bottom font-normal">
                  <span className={`block text-[13.5px] leading-snug ${h.isBase ? "font-semibold text-label-primary" : "font-medium text-label-primary"}`}>{h.name}</span>
                  {h.stale && <span className="mt-0.5 block text-[12px] text-label-tertiary" role="status">Working it out again…</span>}
                  {!h.isBase && (
                    <span className="mt-1.5 flex justify-end gap-1 print:hidden">
                      <button type="button" disabled={h.stale} onClick={() => onUse(h.id)} className="inline-flex items-center gap-1 rounded-full bg-label-primary px-2.5 py-1 text-[12px] font-medium text-white hover:bg-label-primary/90 disabled:opacity-40">
                        <Check className="h-3 w-3" /> Make it my plan
                      </button>
                      <button type="button" onClick={() => onRemove(h.id)} aria-label={`Stop comparing ${h.name}`} className="rounded-full p-1 text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map(({ g, rows: grs }) => (
            <tbody key={g}>
              <tr>
                <th scope="colgroup" colSpan={heads.length + 1} className="pb-2 pt-6 text-left text-[11.5px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">
                  {GROUP_TITLES[g]}
                </th>
              </tr>
              {grs.map((r) => (
                <tr key={r.id} className="border-t border-separator align-top">
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                    <span className={`block ${r.emphasis ? "font-semibold text-label-primary" : "text-label-primary"}`}>{r.label}</span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-label-tertiary">{r.meaning}</span>
                  </th>
                  {r.values.map((v, i) => (
                    <td
                      key={heads[i]?.id ?? i}
                      className={`px-3 py-2.5 text-right tabular-nums transition-opacity ${heads[i]?.stale ? "opacity-40" : ""} ${r.id === "tools" || r.id === "uncovered" || r.group === "choice" ? "text-[13px] leading-snug" : ""} ${r.emphasis ? "font-semibold" : ""} ${same(r, i) ? "text-label-tertiary" : i > 0 ? tone(r, r.numbers[0], r.numbers[i]) || "text-label-primary" : "text-label-primary"}`}
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        {toggle}
      </div>

      {/* Phone: the plan against one scenario at a time. */}
      <div className="md:hidden print:hidden">
        {heads.length > 1 && (
          <div role="radiogroup" aria-label="Compare with" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {heads.slice(1).map((h, k) => (
              <button
                key={h.id}
                type="button"
                role="radio"
                aria-checked={col === k + 1}
                onClick={() => setMobileCol(k + 1)}
                className={`shrink-0 rounded-full border px-3.5 py-2 text-[13.5px] ${col === k + 1 ? "border-label-primary bg-label-primary text-white" : "border-separator bg-white text-label-primary"}`}
              >
                {h.name}
              </button>
            ))}
            {canAdd && (
              <button type="button" onClick={onAdd} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-label-tertiary px-3.5 py-2 text-[13.5px] text-label-primary">
                <Plus className="h-3.5 w-3.5" /> Another
              </button>
            )}
          </div>
        )}
        <table className="w-full table-fixed text-[14px]">
          <colgroup>
            <col className={col > 0 ? "w-[46%]" : "w-[60%]"} />
            <col />
            {col > 0 && <col />}
          </colgroup>
          <thead>
            <tr className="text-[12px] text-label-tertiary">
              <th scope="col" className="pb-2 text-left font-normal">
                <span className="sr-only">Figure</span>
              </th>
              <th scope="col" className="pb-2 text-right font-semibold">{heads[0]?.name}</th>
              {col > 0 && <th scope="col" className="pb-2 pl-3 text-right font-semibold">This version</th>}
            </tr>
          </thead>
          {groups.map(({ g, rows: grs }) => (
            <tbody key={g}>
              <tr>
                <th scope="colgroup" colSpan={3} className="pb-1.5 pt-5 text-left text-[11.5px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">
                  {GROUP_TITLES[g]}
                </th>
              </tr>
              {grs.map((r) => (
                <tr key={r.id} className="border-t border-separator align-top">
                  <th scope="row" className={`py-2 pr-2 text-left font-normal ${r.emphasis ? "font-semibold" : ""}`}>
                    {r.label}
                  </th>
                  <td className="py-2 text-right tabular-nums text-label-secondary">{r.values[0]}</td>
                  {col > 0 && <td className={`py-2 pl-3 text-right tabular-nums transition-opacity ${heads[col]?.stale ? "opacity-40" : ""} ${r.emphasis ? "font-semibold" : ""} ${same(r, col) ? "text-label-tertiary" : tone(r, r.numbers[0], r.numbers[col])}`}>{r.values[col]}</td>}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        {toggle}
        {col > 0 && (
          <div className="mt-4 flex gap-2">
            <button type="button" disabled={heads[col]?.stale} onClick={() => onUse(heads[col].id)} className="rounded-full bg-label-primary px-4 py-2.5 text-[14px] font-medium text-white disabled:opacity-40">
              Make it my plan
            </button>
            <button type="button" onClick={() => onRemove(heads[col].id)} className="rounded-full px-3 py-2.5 text-[14px] text-label-secondary">
              Stop comparing
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
