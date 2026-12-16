/**
 * ComparisonMatrix: options side by side on the dimensions the records hold.
 * Every cell says what it is: a yes, a no, does not apply, or not in the
 * records, never a blank that could be read as either. A real table, with
 * the first column held in view while the rest scrolls on a phone.
 */

import { Check, Minus } from "lucide-react";

import type { MatrixCell, MatrixRow } from "@/domains/visual/schema";
export type { MatrixCell, MatrixRow };

function Cell({ cell, onTint = false }: { cell: MatrixCell; /** On the highlighted row's tint, quiet text needs the darker grey to keep its contrast. */ onTint?: boolean }) {
  const quiet = onTint ? "text-label-secondary" : "text-label-tertiary";
  switch (cell.kind) {
    case "yes":
      return (
        <span className="inline-flex items-start gap-1.5 text-label-primary">
          <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-evergreen-700" />
          <span>{cell.text ?? "Yes"}</span>
        </span>
      );
    case "no":
      return (
        <span className="inline-flex items-start gap-1.5 text-label-secondary">
          <Minus aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${quiet}`} />
          <span>{cell.text ?? "No"}</span>
        </span>
      );
    case "na":
      return <span className={quiet}>{cell.text ?? "Does not apply"}</span>;
    case "unknown":
      return <span className={`italic ${quiet}`}>{cell.text ?? "Not in HeyPsych’s records"}</span>;
    default:
      return <span className="text-label-primary">{cell.text}</span>;
  }
}

export function ComparisonMatrix({ caption, columns, rows, note }: { caption: string; columns: string[]; rows: MatrixRow[]; note?: string }) {
  if (rows.length === 0) return null;
  return (
    <figure>
      <div className="overflow-x-auto rounded-[22px] bg-white ring-1 ring-separator">
        <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="bg-ivory/70">
              <th scope="col" className="sticky left-0 z-10 bg-ivory px-4 py-3 text-[12.5px] font-semibold text-label-secondary">
                Option
              </th>
              {columns.map((c) => (
                <th key={c} scope="col" className="px-4 py-3 text-[12.5px] font-semibold text-label-secondary">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={`border-t border-separator align-top ${r.current ? "bg-evergreen-50/60" : ""}`}>
                <th scope="row" className={`sticky left-0 z-10 w-[11rem] px-4 py-3.5 font-normal ${r.current ? "bg-evergreen-50" : "bg-white"}`}>
                  {r.href ? (
                    <a href={r.href} className="font-semibold text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-evergreen-700">
                      {r.label}
                    </a>
                  ) : (
                    <span className="font-semibold text-label-primary">{r.label}</span>
                  )}
                  {r.current && <span className="mt-0.5 block text-[12px] font-medium text-evergreen-800">This page</span>}
                  {r.sub && <span className={`mt-0.5 block text-[12.5px] ${r.current ? "text-label-secondary" : "text-label-tertiary"}`}>{r.sub}</span>}
                </th>
                {r.cells.map((cell, i) => (
                  <td key={i} className="px-4 py-3.5 leading-snug">
                    <Cell cell={cell} onTint={r.current} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <figcaption className="mt-2.5 text-[12.5px] leading-relaxed text-label-tertiary">{note}</figcaption>}
    </figure>
  );
}
