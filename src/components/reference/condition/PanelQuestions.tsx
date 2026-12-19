/**
 * The questions people ask about one part of a condition (its signs, getting
 * assessed, treatment, daily life, finding care), from the record. Each
 * answer is in the page (closed, not absent), so it matches the FAQPage
 * structured data and find-in-page; the questions alone are quick to scan.
 * The first few show; the rest of this part's questions are one step away.
 * Two independent columns on wide screens, so opening one answer never moves
 * the other column.
 */

import { ParsedContent } from "@/components/ui/parsed-content";
import type { Question } from "@/domains/visual/condition-reference";

const FIRST = 4;

function Item({ q }: { q: Question }) {
  return (
    <li className="border-b border-separator">
      <details className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-start justify-between gap-4 py-4 text-[16.5px] font-medium leading-snug text-label-primary hover:text-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
          <span>{q.q}</span>
          <span aria-hidden className="mt-0.5 shrink-0 text-[20px] leading-none text-label-tertiary transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none">
            +
          </span>
        </summary>
        <div className="hp-reading pb-5 pr-8 text-label-secondary">
          <ParsedContent content={q.a} />
        </div>
      </details>
    </li>
  );
}

function Columns({ items }: { items: Question[] }) {
  const half = Math.ceil(items.length / 2);
  return (
    <div className="grid lg:grid-cols-2 lg:gap-x-14">
      {[items.slice(0, half), items.slice(half)].map((col, i) =>
        col.length ? (
          <ul key={i} className={`border-t border-separator ${i === 1 ? "max-lg:border-t-0" : ""}`}>
            {col.map((q) => (
              <Item key={q.q} q={q} />
            ))}
          </ul>
        ) : null,
      )}
    </div>
  );
}

export function PanelQuestions({ id, questions, subject }: { id: string; questions: Question[]; subject: string }) {
  if (questions.length === 0) return null;
  const rest = questions.slice(FIRST);
  return (
    <section aria-labelledby={`${id}-title`} id={id} className="scroll-mt-32">
      <h3 id={`${id}-title`} className="hp-heading">
        Questions people ask
      </h3>
      <div className="mt-5">
        <Columns items={questions.slice(0, FIRST)} />
      </div>
      {rest.length > 0 && (
        <details className="group/more mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 [&::-webkit-details-marker]:hidden">
            <span className="group-open/more:hidden">
              {rest.length} more {rest.length === 1 ? "question" : "questions"} about {subject}
            </span>
            <span className="hidden group-open/more:inline">Fewer questions</span>
          </summary>
          <div className="mt-2">
            <Columns items={rest} />
          </div>
        </details>
      )}
    </section>
  );
}
