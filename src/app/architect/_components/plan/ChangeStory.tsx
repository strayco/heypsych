"use client";

/**
 * What a change does, told in the order the engines work it out: the work
 * the practice needs, the tools that do it, the money, what is still
 * uncertain, and what has to happen. Every line comes from `explainChange`.
 */

import type { ChangeTopic, PracticeChange } from "@/domains/architect/plan";

const TOPICS: { id: ChangeTopic; label: string }[] = [
  { id: "work", label: "The work" },
  { id: "tools", label: "The tools" },
  { id: "money", label: "The money" },
  { id: "unknowns", label: "Not yet known" },
  { id: "steps", label: "What it takes" },
];

export function ChangeStory({ change, compact = false, topics }: { change: PracticeChange; compact?: boolean; topics?: ChangeTopic[] }) {
  const groups = TOPICS.filter((t) => !topics || topics.includes(t.id))
    .map((t) => ({ ...t, lines: change.lines.filter((l) => l.topic === t.id) }))
    .filter((g) => g.lines.length > 0);
  if (groups.length === 0) return <p className="text-[14px] text-label-secondary">The work, the tools and the next steps stay the same; the difference is in the figures above.</p>;
  return (
    <dl className={compact ? "space-y-2.5" : "space-y-3"}>
      {groups.map((g) => (
        <div key={g.id} className="grid grid-cols-[6.5rem_1fr] gap-x-3 max-sm:grid-cols-1">
          <dt className="pt-[3px] text-[11.5px] font-semibold uppercase tracking-[0.07em] text-label-tertiary">{g.label}</dt>
          <dd className="space-y-1 text-[14px] leading-snug text-label-primary">
            {g.lines.map((l, i) => (
              <p key={i}>{l.text}</p>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
