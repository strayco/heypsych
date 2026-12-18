/**
 * A decision-first treatment comparison, from `compareTreatments`.
 *
 * First the differences that change a decision, as a real table on wide
 * screens and dimension by dimension on phones (no sideways scrolling);
 * then what the treatments share, the evidence each record gives, and how
 * the comparison is made. No score, no overall winner, no recommendation.
 */

import Link from "next/link";
import type { ComparisonCell, TreatmentComparisonModel } from "@/domains/visual/treatment-comparison";

const DOTS = ["bg-evergreen-600", "bg-sky-600", "bg-bronze-500", "bg-mist-500"];

function Cell({ cell }: { cell: ComparisonCell }) {
  if (cell.empty) return <p className="text-[15px] italic text-label-tertiary">{cell.emptyText}</p>;
  return (
    <div>
      {cell.label && <p className="text-[13px] font-semibold text-label-tertiary">{cell.label}</p>}
      {cell.text && <p className={`text-[15.5px] leading-relaxed text-label-primary ${cell.label ? "mt-1" : ""}`}>{cell.text}</p>}
      {cell.items.length > 0 && <Items items={cell.items} spaced={Boolean(cell.label)} />}
      {cell.more && cell.more.items.length > 0 && (
        <>
          <p className="mt-3 text-[13px] font-semibold text-label-tertiary">{cell.more.label}</p>
          <Items items={cell.more.items} spaced />
        </>
      )}
    </div>
  );
}

function Items({ items, spaced }: { items: ComparisonCell["items"]; spaced: boolean }) {
  return (
    <ul className={`space-y-1.5 ${spaced ? "mt-1.5" : ""}`}>
      {items.map((item) => (
        <li key={item.text} className={`text-[15.5px] leading-snug ${item.shared ? "text-label-secondary" : "font-medium text-label-primary"}`}>
          {item.text}
          {item.note && <span className="hp-figures font-normal text-label-tertiary"> · {item.note}</span>}
          {item.shared && <span className="whitespace-nowrap font-normal text-label-tertiary"> · in common</span>}
        </li>
      ))}
    </ul>
  );
}

function Name({ name, slug, i }: { name: string; slug: string; i: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOTS[i % DOTS.length]}`} />
      <Link href={`/treatments/${slug}`} className="font-semibold text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-evergreen-700">
        {name}
      </Link>
    </span>
  );
}

export function TreatmentComparisonView({ model, headingLevel = 2 }: { model: TreatmentComparisonModel; headingLevel?: 2 | 3 }) {
  const { treatments, rows, shared, evidence, usesSummary, updated, effectsNote } = model;
  const anyShared = rows.some((r) => r.cells.some((c) => c.items.some((i) => i.shared)));
  const tableNote = [effectsNote, anyShared ? "“In common” marks what every treatment here shares." : null].filter(Boolean).join(" ");
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div>
      {usesSummary && <p className="max-w-[52rem] font-display text-[22px] leading-snug text-label-primary sm:text-[26px]">{usesSummary}</p>}

      {/* What differs ---------------------------------------------------- */}
      <section aria-labelledby="cmp-differs" className="mt-10">
        <H id="cmp-differs" className="hp-heading">
          Where they differ
        </H>
        {/* Wide screens: a table. */}
        <div className="mt-5 hidden overflow-hidden rounded-[22px] bg-white ring-1 ring-separator md:block">
          <table className="comparison-table w-full table-fixed border-collapse text-left">
            <caption className="sr-only">{treatments.map((t) => t.name).join(" and ")}, side by side on what each record holds</caption>
            <thead>
              <tr className="bg-ivory/70">
                <th scope="col" className="w-[13rem] px-5 py-4 text-[13px] font-semibold text-label-tertiary">
                  <span className="sr-only">Dimension</span>
                </th>
                {treatments.map((t, i) => (
                  <th key={t.slug} scope="col" className="px-5 py-4 align-top text-[16px]">
                    <Name name={t.name} slug={t.slug} i={i} />
                    {t.classLine && <span className="mt-1 block pl-[18px] text-[13.5px] font-normal text-label-secondary">{t.classLine}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-separator align-top">
                  <th scope="row" className="px-5 py-5 text-[14.5px] font-semibold text-label-primary">
                    {r.label}
                  </th>
                  {r.cells.map((c, i) => (
                    <td key={treatments[i].slug} className="px-5 py-5">
                      <Cell cell={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Phones: dimension by dimension. */}
        <div className="mt-5 md:hidden">
          {rows.map((r) => (
            <div key={r.id} className="border-t border-separator py-5">
              <h3 data-heading="sans" className="hp-subheading">
                {r.label}
              </h3>
              <ul className="mt-3 space-y-4">
                {r.cells.map((c, i) => (
                  <li key={treatments[i].slug}>
                    <p className="text-[14.5px]">
                      <Name name={treatments[i].name} slug={treatments[i].slug} i={i} />
                    </p>
                    <div className="mt-1.5 pl-[18px]">
                      <Cell cell={c} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {tableNote && <p className="mt-3 text-[13.5px] leading-relaxed text-label-tertiary">{tableNote}</p>}
      </section>

      {/* What they share --------------------------------------------------- */}
      {shared.length > 0 && (
        <section aria-labelledby="cmp-shared" className="mt-14">
          <H id="cmp-shared" className="hp-heading">
            What they share
          </H>
          <ul className="mt-4 grid max-w-[54rem] gap-3">
            {shared.map((s) => (
              <li key={s} className="flex gap-3 text-[16.5px] leading-relaxed text-label-primary">
                <span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-botanical-500" />
                {s}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* The evidence ------------------------------------------------------ */}
      {evidence.some((e) => e.text || e.placeInCare) && (
        <section aria-labelledby="cmp-evidence" className="mt-14">
          <H id="cmp-evidence" className="hp-heading">
            The evidence each record gives
          </H>
          <div className={`mt-5 grid gap-x-12 gap-y-8 ${treatments.length > 2 ? "lg:grid-cols-3" : "md:grid-cols-2"}`}>
            {evidence.map((e, i) => (
              <div key={e.slug} className="border-t border-separator pt-4">
                <p className="text-[15.5px]">
                  <Name name={e.name} slug={e.slug} i={i} />
                </p>
                {e.text && <p className="mt-2 text-[16px] leading-relaxed text-label-primary">{e.text}</p>}
                {e.placeInCare && <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">{e.placeInCare}</p>}
                {e.sources > 0 && (
                  <Link href={`/treatments/${e.slug}#guide-sources`} className="mt-3 inline-flex min-h-10 items-center text-[14.5px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                    {e.sources} {e.sources === 1 ? "source" : "sources"} on its page
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Method ------------------------------------------------------------ */}
      <section aria-labelledby="cmp-method" className="mt-14 max-w-[54rem] border-t border-separator pt-6">
        <H id="cmp-method" className="hp-subheading">
          How this comparison is made
        </H>
        <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">
          Every value comes from each treatment’s record on HeyPsych ({updated.map((u) => `${u.name}${u.date ? `, updated ${u.date}` : ""}`).join("; ")}). Nothing is scored and there is no overall winner. Where a record says nothing, the comparison says so. Which treatment fits depends on the person and is worked out with a clinician.
        </p>
      </section>
    </div>
  );
}
