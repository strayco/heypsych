"use client";

/**
 * Two to four products, leading with where their records differ: what each
 * costs at the practice's headcount (the cost engine's figures, worked out
 * on the server), who our reviewers suggest it for, then every need where
 * the records disagree, in the atlas's vocabulary. What they share folds
 * away; work none of them lists is named, because it still needs another
 * product or a manual routine.
 *
 * A real table on wide screens; on a phone each row stacks, product by
 * product, so nothing scrolls sideways.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Minus, Plus, X } from "lucide-react";
import type { CompareFacts, CoverageStatus, NeedCell, NeedDef } from "@/domains/landscape/compare-core";
import { cellDetail, compareNeeds, priceAt } from "@/domains/landscape/compare-core";
import { CoverageBadge, CoverageLegend } from "./CoverageStatus";

const BAA_TEXT = { yes: "Signs a BAA", no: "No BAA", unknown: "Not stated", na: "Does not apply" } as const;

/** "Client payments" reads "client payments" mid-sentence; "AI-drafted notes" keeps its capitals. */
function soft(s: string): string {
  return s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s;
}
const STATUS_WORDS: Record<string, string> = { verified: "Verified", vendor_provided: "Vendor states", public_source: "Public source", unverified: "Unverified" };

interface Row {
  id: string;
  label: string;
  sub?: string;
  cells: React.ReactNode[];
}

function NeedCellView({ cell, need }: { cell: NeedCell; need: NeedDef }) {
  const detail = cellDetail(cell, need);
  const onlyUnverified = cell.status === "unknown" && cell.unverified.length > 0;
  // On a phone the badge says how much; naming what is missing is enough to say which part.
  const short = detail.some((d) => d.startsWith("Not in our records")) ? detail.filter((d) => !d.startsWith("Includes ")) : detail;
  return (
    <div>
      <CoverageBadge status={cell.status} label={onlyUnverified ? "Not verified" : undefined} />
      {detail.length > 0 && (
        <>
          <ul className="mt-1.5 hidden space-y-0.5 text-[13.5px] leading-snug text-label-secondary md:block">
            {detail.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
          <ul className="mt-1 space-y-0.5 text-[13.5px] leading-snug text-label-secondary md:hidden">
            {short.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Table({ rows, products, caption, onRemove }: { rows: Row[]; products: CompareFacts[]; caption: string; onRemove?: (slug: string) => void }) {
  return (
    <>
      {/* Wide screens: a table. */}
      <div className="hidden overflow-hidden rounded-[24px] bg-white ring-1 ring-separator md:block">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-separator bg-ivory/60">
              <th scope="col" className="w-[13rem] px-5 py-4 align-bottom text-[13px] font-semibold text-label-secondary lg:w-[15rem]">
                <span className="sr-only">Need</span>
              </th>
              {products.map((p) => (
                <th key={p.slug} scope="col" className="px-4 py-4 align-bottom font-normal">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={p.href} className="font-display text-[20px] font-semibold leading-tight tracking-[-0.01em] text-label-primary hover:text-evergreen-800 hover:underline hover:decoration-separator-opaque hover:underline-offset-4">
                        {p.name}
                      </Link>
                      <p className="mt-0.5 text-[13px] leading-snug text-label-secondary">{p.kind}</p>
                    </div>
                    {onRemove && (
                      <button type="button" onClick={() => onRemove(p.slug)} aria-label={`Remove ${p.name}`} className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                        <X aria-hidden className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-separator align-top first:border-t-0">
                <th scope="row" className="px-5 py-4 font-normal">
                  <span className="block text-[15px] font-semibold leading-snug text-label-primary">{r.label}</span>
                  {r.sub && <span className="mt-0.5 block text-[13px] leading-snug text-label-tertiary">{r.sub}</span>}
                </th>
                {r.cells.map((c, i) => (
                  <td key={products[i].slug} className="px-4 py-4 text-[15px] leading-snug text-label-primary">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phones: each row stacks, product by product. */}
      <div className="divide-y divide-[var(--color-separator)] overflow-hidden rounded-[20px] bg-white ring-1 ring-separator md:hidden">
        {rows.map((r) => (
          <section key={r.id} aria-label={r.label} className="px-4 py-3.5">
            <h4 className="text-[15.5px] font-semibold leading-snug text-label-primary">
              {r.label}
              {r.sub && <span className="font-normal text-label-tertiary"> · {r.sub}</span>}
            </h4>
            <dl className="mt-2 space-y-2">
              {r.cells.map((c, i) => (
                <div key={products[i].slug} className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] gap-3">
                  <dt className="pt-0.5 text-[13.5px] font-medium leading-snug text-label-secondary">{products[i].name}</dt>
                  <dd className="min-w-0 text-[14.5px] leading-snug text-label-primary">{c}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </>
  );
}

function Headcount({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  const btn =
    "flex h-11 w-11 items-center justify-center rounded-full bg-white text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-label-tertiary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  return (
    <div role="group" aria-label="Clinicians in the practice" className="flex items-center gap-3">
      <span className="text-[15px] text-label-secondary">Clinicians</span>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="One fewer clinician">
        <Minus aria-hidden className="h-4 w-4" />
      </button>
      <output aria-live="polite" className="hp-figures w-7 text-center text-[20px] font-semibold text-label-primary">
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="One more clinician">
        <Plus aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}

export function CompareTable({
  products,
  needs,
  focus = null,
  maxClinicians,
  onRemove,
}: {
  products: CompareFacts[];
  needs: NeedDef[];
  /** The need the visitor came from; its row leads. */
  focus?: string | null;
  maxClinicians: number;
  onRemove?: (slug: string) => void;
}) {
  const [clinicians, setClinicians] = useState(1);
  const comparison = useMemo(() => compareNeeds(needs, products, focus), [needs, products, focus]);
  const focusNeed = focus ? needs.find((n) => n.id === focus) ?? null : null;

  const priceRow: Row = {
    id: "price",
    label: "Published price",
    sub: `A month for ${clinicians === 1 ? "one clinician" : `${clinicians} clinicians`}, lowest to highest plan`,
    cells: products.map((p) => {
      const c = priceAt(p, clinicians);
      return (
        <span key={p.slug}>
          <span className={`hp-figures block font-semibold ${c.words ? "text-[15px]" : "text-[19px]"}`}>{c.text}</span>
          {c.words && <span className="mt-0.5 block text-[13px] text-label-tertiary">The vendor’s words</span>}
        </span>
      );
    }),
  };
  const suitsRow: Row = {
    id: "suits",
    label: "HeyPsych’s notes suggest it for",
    cells: products.map((p) =>
      p.suits ? (
        <span key={p.slug}>
          <span className="block font-medium">{p.suits.label}</span>
          <span className="mt-0.5 block text-[13.5px] leading-snug text-label-secondary md:text-[14px] md:leading-relaxed">{p.suits.note}</span>
        </span>
      ) : (
        <span key={p.slug} className="text-label-tertiary">
          Not positioned yet
        </span>
      )
    ),
  };
  const needRow = (row: { need: NeedDef; cells: NeedCell[] }): Row => ({
    id: row.need.id,
    label: row.need.title,
    sub: row.need.domainTitle,
    cells: row.cells.map((cell, i) => <NeedCellView key={products[i].slug} cell={cell} need={row.need} />),
  });
  const baaStates = products.map((p) => p.baa.state);
  const baaRow: Row = {
    id: "baa",
    label: "Business associate agreement",
    sub: "As each record states it",
    cells: products.map((p) => (
      <span key={p.slug}>
        <span className="block font-medium">{BAA_TEXT[p.baa.state]}</span>
        {p.baa.source && (
          <a href={p.baa.source.url} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-block text-[13px] text-label-tertiary underline decoration-separator-opaque underline-offset-2 hover:text-evergreen-700">
            {(p.baa.source.status && STATUS_WORDS[p.baa.source.status]) || "Source"}
            {p.baa.source.date ? ` · ${p.baa.source.date}` : ""} <span aria-hidden>↗</span>
          </a>
        )}
      </span>
    )),
  };
  const freeRow: Row = {
    id: "free",
    label: "Free plan or trial",
    cells: products.map((p) =>
      p.freePlan ? (
        "Free plan"
      ) : p.trialDays > 0 ? (
        `${p.trialDays}-day trial`
      ) : (
        <span key={p.slug} className="text-label-tertiary">
          None stated
        </span>
      )
    ),
  };
  const addOnRow: Row = {
    id: "addons",
    label: "Add-ons",
    sub: "Charged on top, in the vendor’s words",
    cells: products.map((p) =>
      p.addOns.length ? (
        <ul key={p.slug} className="space-y-1">
          {p.addOns.map((a) => (
            <li key={a.label}>
              {a.label}
              {a.price && <span className="text-label-secondary"> · {a.price}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <span key={p.slug} className="text-label-tertiary">
          None listed
        </span>
      )
    ),
  };

  const differs = (values: string[]) => new Set(values).size > 1;
  const leading: Row[] = [priceRow, suitsRow];
  const factRows: Row[] = [];
  const sameFacts: Row[] = [];
  (differs(baaStates) ? factRows : sameFacts).push(baaRow);
  (differs(products.map((p) => `${p.freePlan}|${p.trialDays}`)) ? factRows : sameFacts).push(freeRow);
  (differs(products.map((p) => p.addOns.map((a) => a.label).join("|"))) ? factRows : sameFacts).push(addOnRow);

  const differRows = [...leading, ...comparison.differs.map(needRow), ...factRows];
  const sameRows = [...comparison.same.map(needRow), ...sameFacts];
  const statuses = new Set<CoverageStatus>([...comparison.differs, ...comparison.same].flatMap((r) => r.cells.map((c) => c.status)));
  const names = products.map((p) => p.name);
  const all = names.length === 2 ? "both" : `all ${names.length}`;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h2 className="hp-heading">Where they differ</h2>
          {focusNeed && (
            <p className="mt-1.5 text-[15px] text-label-secondary">
              Starting from{" "}
              <Link href={`/practice#${focusNeed.id}`} className="hp-link">
                {soft(focusNeed.title)}
              </Link>{" "}
              in the technology landscape.
            </p>
          )}
        </div>
        <Headcount value={clinicians} max={maxClinicians} onChange={setClinicians} />
      </div>

      <div className="mt-5">
        <Table rows={differRows} products={products} caption={`Where ${names.join(", ")} differ`} onRemove={onRemove} />
      </div>

      {comparison.switching && (comparison.switching.gains.length > 0 || comparison.switching.loses.length > 0) && (
        <div className="mt-5 rounded-[22px] bg-ivory px-5 py-4 sm:px-6">
          <h3 className="hp-subheading">
            Moving from {comparison.switching.from} to {comparison.switching.to}
          </h3>
          <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-label-primary">
            {comparison.switching.gains.length > 0 && (
              <li>
                {comparison.switching.to}’s record adds: {comparison.switching.gains.map(soft).join(", ")}.
              </li>
            )}
            {comparison.switching.loses.length > 0 && (
              <li>
                Its record doesn’t list, where {comparison.switching.from}’s does: {comparison.switching.loses.map(soft).join(", ")}. Check before you switch.
              </li>
            )}
          </ul>
        </div>
      )}

      {comparison.noneLists.length > 0 && (
        <p className="mt-5 max-w-[60rem] text-[15px] leading-relaxed text-label-secondary">
          <span className="font-medium text-label-primary">None of their records lists </span>
          {comparison.noneLists.map((n) => soft(n.title)).join(", ")}. For these you would need another product or service, or handle them by hand.
        </p>
      )}

      {sameRows.length > 0 && (
        <details className="group mt-8 rounded-[24px] border border-separator px-5 py-1 sm:px-6">
          <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-label-primary [&::-webkit-details-marker]:hidden">
            Where their records agree
            <span className="flex items-center gap-2 text-[14px] font-normal text-label-secondary">
              {sameRows.length} {sameRows.length === 1 ? "row" : "rows"}, the same for {all}
              <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
            </span>
          </summary>
          <div className="pb-5 pt-2">
            <Table rows={sameRows} products={products} caption={`Where ${names.join(", ")} are the same`} />
          </div>
        </details>
      )}

      <div className="mt-10 border-t border-separator pt-6">
        <CoverageLegend statuses={[...statuses]} />
        <p className="mt-5 max-w-[60rem] text-[13.5px] leading-relaxed text-label-tertiary">
          From each product’s record in HeyPsych’s catalog: capabilities and compliance as the vendor states them unless a source is shown, prices from each vendor’s published plans. How many needs a product covers is not a measure of quality. Confirm prices and BAA terms with the vendor.
        </p>
      </div>
    </div>
  );
}
