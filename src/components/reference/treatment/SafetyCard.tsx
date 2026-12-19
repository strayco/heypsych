/**
 * What deserves attention before anything else about a medicine: every
 * boxed warning (the FDA's most serious kind), each on its own line, then
 * the serious risks its record names, with the way to the whole list. A
 * medicine without a boxed warning still names its serious risks here, in
 * a quieter card: amber is kept for boxed warnings. Where a warning
 * concerns suicidal thoughts, the crisis line is part of it.
 */

import { Phone, ShieldAlert } from "lucide-react";
import { highlightSentence, type SafetyModel } from "@/domains/visual/treatment-guide";

export function SafetyCard({ safety, riskCount }: { safety: SafetyModel; /** How many serious risks the risks pathway lists. */ riskCount: number }) {
  const { boxed, highlights, suicideRisk } = safety;
  const line = highlightSentence(highlights);
  if (boxed.length === 0 && !line) return null;
  const amber = boxed.length > 0;
  const more = riskCount > 0 ? (riskCount > highlights.length ? `All ${riskCount} serious risks and what to watch for` : "Serious risks and what to watch for") : "Risks and what to watch for";
  return (
    <section
      aria-labelledby="safety-card-title"
      className={`rounded-[26px] p-6 sm:p-7 ${amber ? "bg-caution-50 ring-1 ring-caution-200" : "bg-white ring-1 ring-separator shadow-[0_1px_2px_rgba(74,67,54,0.05),0_12px_32px_rgba(74,67,54,0.06)]"}`}
    >
      <h2 id="safety-card-title" data-heading="sans" className={`flex items-center gap-2.5 text-[13px] font-semibold uppercase tracking-[0.08em] ${amber ? "text-caution-800" : "text-label-secondary"}`}>
        <ShieldAlert aria-hidden className={`h-[18px] w-[18px] shrink-0 ${amber ? "text-caution-700" : "text-terracotta-600"}`} />
        {amber ? (boxed.length > 1 ? "Boxed warnings" : "Boxed warning") : "Know first"}
      </h2>
      {amber && <p className="mt-1.5 pl-[28px] text-[13.5px] text-caution-800">The FDA’s most serious kind of warning{boxed.length > 1 ? "s" : ""}.</p>}
      {amber && (
        <ul className="mt-4 grid gap-3.5">
          {boxed.map((w) => (
            <li key={w} className="flex gap-3 text-[16.5px] leading-relaxed text-label-primary">
              <span aria-hidden className="mt-[0.62em] h-2 w-2 shrink-0 rounded-full bg-caution-600" />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}
      {(line || riskCount > 0) && (
        <div className={amber ? "mt-5 border-t border-caution-200 pt-4" : "mt-4"}>
          {line && <p className="text-[15.5px] leading-relaxed text-label-primary">{line}</p>}
          <a href="#risks" className="mt-1 inline-flex min-h-11 items-center text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-300 underline-offset-4 hover:decoration-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            {more}
          </a>
        </div>
      )}
      {suicideRisk && (
        <p className="mt-3 flex items-center gap-2.5 rounded-[14px] bg-white/80 px-3.5 py-2.5 text-[14.5px] text-label-primary ring-1 ring-caution-200">
          <Phone aria-hidden className="h-4 w-4 shrink-0 text-terracotta-700" />
          <span>
            Thoughts of suicide? Call or text{" "}
            <a href="tel:988" className="font-semibold underline underline-offset-4">
              988
            </a>{" "}
            in the US, any time.
          </span>
        </p>
      )}
    </section>
  );
}
