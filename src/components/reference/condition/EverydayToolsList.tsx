/**
 * A few apps or coaching services for daily life, from the one patient-tools
 * catalog, with the rule that chose them stated beside them (see
 * `everydayTools` in domains/visual/condition-reference). Each opens its
 * profile; the whole list is one link away.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { EverydayTools } from "@/domains/visual/condition-reference";

export function EverydayToolsList({ tools, showMore = true }: { tools: EverydayTools; /** The link to the whole list, unless the page already shows it. */ showMore?: boolean }) {
  return (
    <div>
      <ul className="grid gap-4 md:grid-cols-3">
        {tools.apps.map((a) => (
          <li key={a.slug} className="relative flex flex-col rounded-[22px] bg-surface p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
            <Link href={a.href} className="hp-subheading after:absolute after:inset-0 after:rounded-[22px] after:content-[''] hover:text-evergreen-800 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent">
              {a.name}
            </Link>
            {a.summary && <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">{a.summary}</p>}
            <p className="mt-auto pt-4 text-[13.5px] leading-snug text-label-tertiary">{[a.cost, a.evidence].filter(Boolean).join(" · ")}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-[52rem] text-[13.5px] leading-relaxed text-label-tertiary">{tools.criterion}</p>
      {showMore && tools.more && (
        <Link href={tools.more.href} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
          {tools.more.label} <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
