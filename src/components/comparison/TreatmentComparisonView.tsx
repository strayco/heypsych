/**
 * A decision-first treatment comparison, from `compareTreatments`.
 *
 * The treatments stand side by side on every dimension, each in its own
 * colour, at every width: on a phone two treatments keep their two columns,
 * so a difference is read across, not by scrolling from one list to the next.
 * The names stay in view as a sticky header. What they share on a dimension
 * (a use, the same boxed warning, the same way of taking it) is said once,
 * across the columns; the columns hold what differs. Then what else they
 * share, the evidence each record gives, and how the comparison is made. No
 * score, no overall winner, no recommendation.
 *
 * One real table underneath at every width. Three or four treatments are too
 * many columns for a phone, so there each dimension lists them in turn, every
 * cell named and coloured.
 */

import Link from "next/link";
import type { CellItem, ComparisonCell, SharedLine, TreatmentComparisonModel } from "@/domains/visual/treatment-comparison";

/** Each treatment's identity colour: a dot, a column rule, the same everywhere on the page. */
const IDENTITY = [
  { dot: "bg-evergreen-600", rule: "border-evergreen-600" },
  { dot: "bg-sky-600", rule: "border-sky-600" },
  { dot: "bg-bronze-500", rule: "border-bronze-500" },
  { dot: "bg-mist-500", rule: "border-mist-500" },
];

function Items({ items, spaced }: { items: CellItem[]; spaced: boolean }) {
  return (
    <ul className={`space-y-1.5 ${spaced ? "mt-1.5" : ""}`}>
      {items.map((item) => (
        <li key={item.text} className={`text-[15px] leading-snug sm:text-[15.5px] ${item.shared ? "text-label-secondary" : "font-medium text-label-primary"}`}>
          {item.text}
          {item.note && <span className="hp-figures font-normal text-label-tertiary"> · {item.note}</span>}
          {item.shared && <span className="font-normal text-label-tertiary md:whitespace-nowrap"> · in common</span>}
        </li>
      ))}
    </ul>
  );
}

function Cell({ cell }: { cell: ComparisonCell }) {
  if (cell.empty) return <p className="text-[15px] italic text-label-tertiary">{cell.emptyText}</p>;
  return (
    <div>
      {cell.label && <p className="text-[13px] font-semibold text-label-tertiary">{cell.label}</p>}
      {cell.text && <p className={`text-[15px] leading-relaxed text-label-primary sm:text-[15.5px] ${cell.label ? "mt-1" : ""}`}>{cell.text}</p>}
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

function Shared({ line }: { line: SharedLine }) {
  const caution = line.tone === "caution";
  return (
    <div className={`rounded-[16px] px-4 py-3 ${caution ? "bg-caution-50 ring-1 ring-caution-200" : "bg-canvas ring-1 ring-separator md:bg-ivory/60"}`}>
      <p className={`text-[13px] font-semibold ${caution ? "text-caution-800" : "text-label-secondary"}`}>{line.label}</p>
      {line.text && <p className="mt-0.5 text-[15px] leading-relaxed text-label-primary sm:text-[15.5px]">{line.text}</p>}
      {line.items.length > 0 && <p className="mt-0.5 text-[15px] font-medium leading-relaxed text-label-primary sm:text-[15.5px]">{line.items.map((i) => i.text).join(" · ")}</p>}
    </div>
  );
}

function Name({ name, slug, i, sub }: { name: string; slug: string; i: number; sub?: string | null }) {
  return (
    <span className="block">
      <span className="inline-flex items-center gap-2">
        <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${IDENTITY[i % IDENTITY.length].dot}`} />
        <Link href={`/treatments/${slug}`} className="font-semibold text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-evergreen-700">
          {name}
        </Link>
      </span>
      {sub && <span className="mt-0.5 block pl-[18px] text-[13px] font-normal leading-snug text-label-secondary">{sub}</span>}
    </span>
  );
}

export function TreatmentComparisonView({ model, headingLevel = 2, classSaid = false }: { model: TreatmentComparisonModel; headingLevel?: 2 | 3; /** The page already says what kind they are (its subtitle). */ classSaid?: boolean }) {
  const { treatments, rows, evidence, updated, effectsNote } = model;
  const shared = [...(model.sharedClass && !classSaid ? [model.sharedClass] : []), ...model.shared];
  const n = treatments.length;
  // Two treatments keep their columns on a phone; three or four list in turn there.
  const stack = n > 2;
  const anyShared = rows.some((r) => r.cells.some((c) => c.items.some((i) => i.shared)));
  const tableNote = [effectsNote, anyShared ? "“In common” marks what every treatment here shares." : null].filter(Boolean).join(" ");
  const H = headingLevel === 2 ? "h2" : "h3";
  const Sub = headingLevel === 2 ? "h3" : "h4";
  // Phone cells in stacked mode name their treatment, since no header sits above them.
  const stackedCell = stack ? "max-md:border-l-2 max-md:border-t-0 max-md:pl-3 max-md:pt-1" : "";
  // Two columns on a phone meet the page's own margins; between them, a gap.
  const pad = (i: number) => `${i === 0 ? "max-md:pl-0" : ""} ${i === n - 1 ? "max-md:pr-0" : ""}`;
  return (
    <div>
      {/* What differs ---------------------------------------------------- */}
      <section aria-labelledby="cmp-differs">
        <H id="cmp-differs" className="hp-heading">
          Where they differ
        </H>
        <div className="mt-5 md:rounded-[24px] md:bg-white md:px-3 md:pb-3 md:ring-1 md:ring-separator">
          <table className={`w-full table-fixed border-separate border-spacing-0 text-left ${stack ? "max-md:block" : ""}`}>
            <caption className="sr-only">{treatments.map((t) => t.name).join(" and ")}, side by side on what each record holds</caption>
            <thead className={stack ? "max-md:hidden" : ""}>
              <tr>
                <td className="hidden bg-white/95 md:sticky md:top-[69px] md:z-20 md:table-cell md:w-[11.5rem]" />
                {treatments.map((t, i) => (
                  <th key={t.slug} scope="col" className={`sticky top-[69px] z-20 bg-canvas/95 px-1.5 align-bottom text-[15px] backdrop-blur md:bg-white/95 md:px-3 md:text-[16px] ${pad(i)}`}>
                    <span className={`block border-b-2 pb-3 pt-4 ${IDENTITY[i % IDENTITY.length].rule}`}>
                      <Name name={t.name} slug={t.slug} i={i} sub={t.classLine} />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            {rows.map((r) => {
              const span = r.both.length + (r.allSame ? 0 : 1);
              return (
                <tbody key={r.id} className={stack ? "max-md:block" : ""}>
                  {/* On a phone the dimension heads its rows; on a wide screen it is the first column. */}
                  <tr className={`md:hidden ${stack ? "max-md:block" : ""}`}>
                    <th scope="colgroup" colSpan={n} className={`pb-2.5 pt-7 text-left ${stack ? "max-md:block" : ""}`}>
                      <Sub data-heading="sans" className="hp-subheading">
                        {r.label}
                      </Sub>
                    </th>
                  </tr>
                  {r.both.map((line, li) => (
                    <tr key={line.label} className={stack ? "max-md:block" : ""}>
                      {li === 0 && (
                        <th scope="rowgroup" rowSpan={span} className="hidden w-[11.5rem] pb-4 pl-3 pr-2 pt-5 align-top md:table-cell">
                          <Sub data-heading="sans" className="text-[14.5px] font-semibold leading-snug text-label-primary">
                            {r.label}
                          </Sub>
                        </th>
                      )}
                      <td colSpan={n} className={`pb-2.5 align-top md:px-3 md:pt-5 ${li > 0 ? "md:pt-0" : ""} ${stack ? "max-md:block" : ""}`}>
                        <Shared line={line} />
                      </td>
                    </tr>
                  ))}
                  {!r.allSame && (
                    <tr className={stack ? "max-md:block" : ""}>
                      {r.both.length === 0 && (
                        <th scope="rowgroup" className="hidden w-[11.5rem] pb-5 pl-3 pr-2 pt-5 align-top md:table-cell">
                          <Sub data-heading="sans" className="text-[14.5px] font-semibold leading-snug text-label-primary">
                            {r.label}
                          </Sub>
                        </th>
                      )}
                      {r.cells.map((c, i) => (
                        <td key={treatments[i].slug} className={`px-1.5 pb-6 align-top md:px-3 ${pad(i)} ${r.both.length ? "" : "md:pt-5"} ${stack ? "max-md:block max-md:px-0 max-md:pb-4" : ""}`}>
                          <div className={`border-t-2 pt-3 md:pt-4 ${IDENTITY[i % IDENTITY.length].rule} ${stackedCell}`}>
                            {stack && (
                              <p className="mb-1 text-[14px] md:hidden">
                                <Name name={treatments[i].name} slug={treatments[i].slug} i={i} />
                              </p>
                            )}
                            <Cell cell={c} />
                          </div>
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              );
            })}
          </table>
        </div>
        {tableNote && <p className="mt-3 text-[13.5px] leading-relaxed text-label-tertiary">{tableNote}</p>}
      </section>

      {/* What else they share ------------------------------------------- */}
      {shared.length > 0 && (
        <section aria-labelledby="cmp-shared" className="mt-10 max-w-[54rem]">
          <H id="cmp-shared" data-heading="sans" className="hp-subheading">
            Also in common
          </H>
          <p className="mt-1.5 text-[16.5px] leading-relaxed text-label-primary">{shared.join(" ")}</p>
        </section>
      )}

      {/* The evidence ------------------------------------------------------ */}
      {evidence.some((e) => e.text || e.placeInCare) && (
        <section aria-labelledby="cmp-evidence" className="mt-14">
          <H id="cmp-evidence" className="hp-heading">
            The evidence each record gives
          </H>
          <div className={`mt-5 grid gap-x-10 gap-y-8 ${n > 2 ? "lg:grid-cols-3" : "md:grid-cols-2"}`}>
            {evidence.map((e, i) => (
              <div key={e.slug} className={`border-t-2 pt-4 ${IDENTITY[i % IDENTITY.length].rule}`}>
                <p className="text-[15.5px]">
                  <Name name={e.name} slug={e.slug} i={i} />
                </p>
                {e.text && <p className="mt-2 text-[16px] leading-relaxed text-label-primary">{e.text}</p>}
                {/* Where it fits in care is the treatment page's to tell in full; a phone keeps the comparison to the evidence. */}
                {e.placeInCare && <p className="mt-2 hidden text-[15px] leading-relaxed text-label-secondary md:block">{e.placeInCare}</p>}
                {e.sources > 0 && (
                  <Link href={`/treatments/${e.slug}#guide-sources`} className="mt-2 inline-flex min-h-11 items-center text-[14.5px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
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
        <H id="cmp-method" data-heading="sans" className="hp-subheading">
          How this comparison is made
        </H>
        <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">
          Every value comes from each treatment’s record on HeyPsych ({updated.map((u) => `${u.name}${u.date ? `, updated ${u.date}` : ""}`).join("; ")}). Nothing is scored and there is no overall winner. Where a record says nothing, the comparison says so; what every treatment shares is said once. Which treatment fits depends on the person and is worked out with a clinician.
        </p>
      </section>
    </div>
  );
}
