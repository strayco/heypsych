/**
 * The professional layer of a condition reference, on the same page after
 * the pathways: overview, criteria, presentations and ICD-10-CM codes,
 * differential diagnosis, course, causes, co-occurring conditions, treatment
 * approaches, illustrative cases and references, in the order a clinician
 * reads a reference. It sits behind one labelled entry (ClinicalLayer), the
 * intentional step from the guided parts to the professional layer. Sections
 * are built from the record by `clinicalDetail()`; the long ones start closed
 * so the layer can be scanned, and an index beside them jumps (and opens)
 * each one. Server-rendered: every word is in the HTML.
 */

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { ParsedContent } from "@/components/ui/parsed-content";
import type { ClinicalBlock, ClinicalSection } from "@/domains/visual/condition-reference";
import { ICD_SYSTEM } from "@/domains/conditions/classification";
import { ClinicalLayer } from "./ClinicalLayer";

const Text = ({ children }: { children: string }) => <ParsedContent content={children} />;

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-[16px] leading-relaxed text-label-primary">
          <span aria-hidden className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-600" />
          <span>
            <Text>{item}</Text>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Block({ block }: { block: ClinicalBlock }) {
  switch (block.kind) {
    case "text":
      return (
        <p className="hp-reading max-w-[44rem]">
          <Text>{block.text}</Text>
        </p>
      );
    case "list":
      return (
        <div className="max-w-[44rem]">
          <Bullets items={block.items} />
        </div>
      );
    case "criteria":
      return (
        <ol className="max-w-[46rem] space-y-3.5">
          {block.items.map((c) => (
            <li key={c.mark} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2">
              <span aria-hidden className="font-display text-[20px] font-semibold leading-[1.45] text-evergreen-800">
                {c.mark}
              </span>
              <div className="text-[16.5px] leading-relaxed text-label-primary">
                <span className="sr-only">Criterion {c.mark}. </span>
                <Text>{c.text}</Text>
                {c.parts.length > 0 && (
                  <ol className="mt-2.5 grid gap-x-8 gap-y-1.5 text-[15.5px] text-label-secondary sm:grid-cols-2">
                    {c.parts.map((p, i) => (
                      <li key={i} className="grid grid-cols-[1.6rem_minmax(0,1fr)]">
                        <span className="hp-figures text-label-tertiary">{i + 1}.</span>
                        <span>
                          <Text>{p}</Text>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </li>
          ))}
        </ol>
      );
    case "fields":
      return (
        <dl className="max-w-[46rem] space-y-5">
          {block.items.map((f, i) => (
            <div key={`${f.label}-${i}`}>
              <dt className="text-[15px] font-semibold text-label-primary">{f.label}</dt>
              <dd className="mt-1.5 text-[16px] leading-relaxed text-label-secondary">
                {f.text && (
                  <p>
                    <Text>{f.text}</Text>
                  </p>
                )}
                {f.items.length > 0 && (
                  <div className={f.text ? "mt-2" : ""}>
                    <Bullets items={f.items} />
                  </div>
                )}
              </dd>
            </div>
          ))}
        </dl>
      );
    case "entries":
      return (
        <div className="max-w-[46rem] divide-y divide-[var(--color-separator)] border-y border-separator">
          {block.items.map((e, i) => (
            <article key={`${e.title}-${i}`} className="py-5">
              <h5 className="text-[16.5px] font-semibold text-label-primary">{e.title}</h5>
              <div className="mt-2 space-y-2.5">
                {e.body.map((p, j) => (
                  <p key={j} className="text-[16px] leading-relaxed text-label-secondary">
                    {p.label && <span className="font-medium text-label-primary">{p.label}: </span>}
                    <Text>{p.text}</Text>
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      );
    case "codes":
      return (
        <table className="w-full max-w-[34rem] border-collapse text-left text-[15.5px]">
          <caption className="caption-bottom pt-2.5 text-left text-[13.5px] text-label-tertiary">{ICD_SYSTEM} is the US clinical modification of ICD-10.</caption>
          <thead>
            <tr className="border-b border-separator text-[13px] text-label-tertiary">
              <th scope="col" className="py-2 pr-6 font-medium">
                Applies to
              </th>
              <th scope="col" className="whitespace-nowrap py-2 font-medium">
                {ICD_SYSTEM}
              </th>
            </tr>
          </thead>
          <tbody>
            {block.items.map((c, i) => (
              <tr key={`${c.label}-${c.code}-${i}`} className="border-b border-separator">
                <td className="py-2.5 pr-6 text-label-primary">{c.label}</td>
                <td className="hp-figures whitespace-nowrap py-2.5 font-semibold text-label-primary">{c.code}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "links":
      return (
        <ul className="flex max-w-[46rem] flex-wrap gap-x-6 gap-y-2">
          {block.items.map((l) => (
            <li key={l.name} className="text-[16px]">
              {l.href ? (
                <Link href={l.href} className="hp-link font-medium">
                  {l.name}
                </Link>
              ) : (
                <span className="text-label-primary">{l.name}</span>
              )}
            </li>
          ))}
        </ul>
      );
    case "references":
      return (
        <ol className="max-w-[46rem] space-y-3">
          {block.items.map((r, i) => (
            <li key={i} className="grid grid-cols-[1.8rem_minmax(0,1fr)] text-[15px] leading-relaxed text-label-secondary">
              <span className="hp-figures text-label-tertiary">{i + 1}.</span>
              <span>
                {r.text}
                {r.url && (
                  <>
                    {" "}
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="hp-link break-all">
                      {r.url.replace(/^https?:\/\//, "")}
                    </a>
                  </>
                )}
              </span>
            </li>
          ))}
        </ol>
      );
  }
}

function Body({ section }: { section: ClinicalSection }) {
  return (
    <div className="space-y-7">
      {section.note && <p className="max-w-[44rem] rounded-2xl bg-ivory px-4 py-3 text-[14px] leading-relaxed text-label-secondary">{section.note}</p>}
      {section.blocks.map((b, i) => (
        <div key={i}>
          {b.label && <h4 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.07em] text-label-tertiary">{b.label}</h4>}
          <Block block={b.block} />
        </div>
      ))}
    </div>
  );
}

function Section({ section }: { section: ClinicalSection }): ReactNode {
  if (section.open) {
    return (
      <section id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-28 border-t border-separator pt-7">
        <h3 id={`${section.id}-title`} className="hp-heading">
          {section.title}
        </h3>
        <div className="mt-5">
          <Body section={section} />
        </div>
      </section>
    );
  }
  return (
    <details id={section.id} className="group scroll-mt-28 border-t border-separator">
      <summary className="flex min-h-[4.5rem] cursor-pointer list-none items-center justify-between gap-4 py-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <h3 className="hp-heading group-hover:text-evergreen-800 sm:inline">{section.title}</h3>
          {section.hint && <span className="mt-1 block whitespace-nowrap text-[14px] text-label-tertiary sm:ml-3 sm:mt-0 sm:inline">{section.hint}</span>}
        </span>
        <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-label-tertiary transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="pb-8 pt-1">
        <Body section={section} />
      </div>
    </details>
  );
}

/** "criteria, ICD-10-CM codes and references", from the sections the record fills. */
function summaryOf(sections: ClinicalSection[]): string {
  const has = (id: string) => sections.some((s) => s.id === id);
  const refs = sections.find((s) => s.id === "cd-references")?.blocks.find((b) => b.block.kind === "references")?.block;
  const parts = [
    has("cd-criteria") ? "diagnostic criteria" : null,
    has("cd-codes") ? `${ICD_SYSTEM} codes` : null,
    has("cd-differential") ? "differential diagnosis" : null,
    has("cd-course") ? "course and outlook" : null,
    has("cd-causes") ? "causes and risk factors" : null,
    has("cd-treatment") ? "treatment approaches" : null,
    refs && refs.kind === "references" ? `${refs.items.length} ${refs.items.length === 1 ? "reference" : "references"}` : null,
  ].filter((p): p is string => !!p);
  if (parts.length === 0) return "The record’s clinical detail, for clinicians and anyone who wants the full picture.";
  const list = parts.length <= 2 ? parts.join(" and ") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `For clinicians, and anyone who wants the full picture: ${list}.`;
}

export function ClinicalDetail({ id, sections, name }: { id: string; sections: ClinicalSection[]; name: string }) {
  if (sections.length === 0) return null;
  return (
    <ClinicalLayer id={id} title="Clinical detail" summary={summaryOf(sections)} sections={sections.map((s) => ({ id: s.id, title: s.title }))}>
      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <div className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
          <nav aria-label={`${name}: clinical detail sections`}>
            <ul className="space-y-0.5 border-l border-separator">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="-ml-px flex min-h-9 items-center border-l-2 border-transparent pl-4 text-[14.5px] text-label-secondary transition-colors hover:border-evergreen-600 hover:text-label-primary">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="min-w-0">
          {sections.map((s) => (
            <Section key={s.id} section={s} />
          ))}
        </div>
      </div>
    </ClinicalLayer>
  );
}
