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

/**
 * On a phone, each option as one block with the same facts in the same order
 * (a definition list per option), instead of a table that scrolls sideways.
 */
function Stacked({ caption, columns, rows }: { caption: string; columns: string[]; rows: MatrixRow[] }) {
  return (
    <ul aria-label={caption} className="space-y-3 md:hidden">
      {rows.map((r) => (
        <li key={r.id} className={`rounded-[22px] p-5 ring-1 ${r.current ? "bg-evergreen-50 ring-evergreen-100" : "bg-white ring-separator"}`}>
          <p className="text-[16.5px] font-semibold leading-snug text-label-primary">
            {r.href ? (
              <a href={r.href} className="underline decoration-separator-opaque underline-offset-4 hover:decoration-evergreen-700">
                {r.label}
              </a>
            ) : (
              r.label
            )}
          </p>
          {r.current && <p className="mt-0.5 text-[12.5px] font-medium text-evergreen-800">This page</p>}
          {r.sub && <p className={`mt-0.5 text-[13.5px] ${r.current ? "text-label-secondary" : "text-label-tertiary"}`}>{r.sub}</p>}
          <dl className="mt-3 divide-y divide-[var(--color-separator)] border-t border-separator text-[14.5px]">
            {r.cells.map((cell, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] gap-x-4 py-2.5">
                <dt className="text-[13px] font-medium leading-snug text-label-secondary">{columns[i]}</dt>
                <dd className="leading-snug">
                  <Cell cell={cell} onTint={r.current} />
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}

export function ComparisonMatrix({ caption, columns, rows, note, stackOnPhone = false }: { caption: string; columns: string[]; rows: MatrixRow[]; note?: string; /** Under 768px, one block per option instead of a sideways-scrolling table. */ stackOnPhone?: boolean }) {
  if (rows.length === 0) return null;
  return (
    <figure>
      {stackOnPhone && <Stacked caption={caption} columns={columns} rows={rows} />}
      <div className={`overflow-x-auto rounded-[22px] bg-white ring-1 ring-separator ${stackOnPhone ? "hidden md:block" : ""}`}>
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
